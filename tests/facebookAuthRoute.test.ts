import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const facebookMock = vi.hoisted(() => ({
  buildAuthUrl: vi.fn(),
  exchangeCodeForToken: vi.fn(),
  getLongLivedUserToken: vi.fn(),
  getFacebookUserId: vi.fn(),
  getFacebookPages: vi.fn(),
}));
const sessionMock = vi.hoisted(() => ({
  setOAuthState: vi.fn(),
  getOAuthState: vi.fn(),
  clearOAuthState: vi.fn(),
  setPendingConnection: vi.fn(),
  getPendingConnection: vi.fn(),
  clearPendingConnection: vi.fn(),
}));
const discoverMock = vi.hoisted(() => ({ discoverIgAccountForPage: vi.fn() }));
const graphClientMock = vi.hoisted(() => ({ createGraphClient: vi.fn() }));
const connectMock = vi.hoisted(() => ({ finalizeConnection: vi.fn() }));

vi.mock("@/lib/auth/facebook", () => facebookMock);
vi.mock("@/lib/auth/session", () => sessionMock);
vi.mock("@/lib/instagram/discoverAccount", () => discoverMock);
vi.mock("@/lib/instagram/graphClient", () => graphClientMock);
vi.mock("@/lib/auth/connectAccount", () => connectMock);

import { GET as startGET } from "../app/api/auth/facebook/route";
import { GET as callbackGET } from "../app/api/auth/facebook/callback/route";
import { POST as selectPOST } from "../app/api/auth/facebook/select/route";

beforeEach(() => {
  vi.resetAllMocks();
  graphClientMock.createGraphClient.mockReturnValue({});
});

describe("GET /api/auth/facebook", () => {
  it("sets the oauth state cookie and redirects to the Facebook auth URL", async () => {
    facebookMock.buildAuthUrl.mockReturnValue("https://www.facebook.com/dialog/oauth?state=abc");

    const res = await startGET();

    expect(sessionMock.setOAuthState).toHaveBeenCalledWith(expect.any(String));
    expect(facebookMock.buildAuthUrl).toHaveBeenCalledWith(expect.any(String));
    expect(res.status).toBe(307);
    expect(res.headers.get("location")).toBe("https://www.facebook.com/dialog/oauth?state=abc");
  });
});

describe("GET /api/auth/facebook/callback", () => {
  it("redirects with the provider error when Facebook returns one", async () => {
    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?error=access_denied")
    );
    expect(res.headers.get("location")).toBe("http://localhost/login?error=access_denied");
  });

  it("redirects with invalid_state when the state does not match", async () => {
    sessionMock.getOAuthState.mockReturnValue("expected-state");

    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?code=abc&state=wrong-state")
    );

    expect(sessionMock.clearOAuthState).toHaveBeenCalledOnce();
    expect(res.headers.get("location")).toBe("http://localhost/login?error=invalid_state");
  });

  it("redirects with no_instagram_account when no page has a linked IG account", async () => {
    sessionMock.getOAuthState.mockReturnValue("state-1");
    facebookMock.exchangeCodeForToken.mockResolvedValue({ accessToken: "short" });
    facebookMock.getLongLivedUserToken.mockResolvedValue({ accessToken: "long", expiresIn: 5184000 });
    facebookMock.getFacebookUserId.mockResolvedValue("fb-1");
    facebookMock.getFacebookPages.mockResolvedValue([{ id: "p1", name: "Page 1", access_token: "pt1" }]);
    discoverMock.discoverIgAccountForPage.mockResolvedValue(null);

    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?code=abc&state=state-1")
    );

    expect(res.headers.get("location")).toBe("http://localhost/login?error=no_instagram_account");
  });

  it("finalizes the connection directly when exactly one candidate qualifies", async () => {
    sessionMock.getOAuthState.mockReturnValue("state-1");
    facebookMock.exchangeCodeForToken.mockResolvedValue({ accessToken: "short" });
    facebookMock.getLongLivedUserToken.mockResolvedValue({ accessToken: "long", expiresIn: 5184000 });
    facebookMock.getFacebookUserId.mockResolvedValue("fb-1");
    facebookMock.getFacebookPages.mockResolvedValue([{ id: "p1", name: "Page 1", access_token: "pt1" }]);
    discoverMock.discoverIgAccountForPage.mockResolvedValue({ igUserId: "ig-1", igUsername: "user1" });

    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?code=abc&state=state-1")
    );

    expect(connectMock.finalizeConnection).toHaveBeenCalledWith({
      fbUserId: "fb-1",
      userAccessToken: "long",
      userTokenExpiresIn: 5184000,
      pageId: "p1",
      pageName: "Page 1",
      pageAccessToken: "pt1",
      igUserId: "ig-1",
      igUsername: "user1",
    });
    expect(sessionMock.setPendingConnection).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost/calendar");
  });

  it("stores pending candidates and redirects to selection when multiple pages qualify", async () => {
    sessionMock.getOAuthState.mockReturnValue("state-1");
    facebookMock.exchangeCodeForToken.mockResolvedValue({ accessToken: "short" });
    facebookMock.getLongLivedUserToken.mockResolvedValue({ accessToken: "long", expiresIn: 5184000 });
    facebookMock.getFacebookUserId.mockResolvedValue("fb-1");
    facebookMock.getFacebookPages.mockResolvedValue([
      { id: "p1", name: "Page 1", access_token: "pt1" },
      { id: "p2", name: "Page 2", access_token: "pt2" },
    ]);
    discoverMock.discoverIgAccountForPage.mockImplementation(async (_client: unknown, pageId: string) => ({
      igUserId: `ig-${pageId}`,
      igUsername: `user-${pageId}`,
    }));

    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?code=abc&state=state-1")
    );

    expect(connectMock.finalizeConnection).not.toHaveBeenCalled();
    expect(sessionMock.setPendingConnection).toHaveBeenCalledWith(
      expect.objectContaining({ fbUserId: "fb-1", candidates: expect.arrayContaining([
        expect.objectContaining({ pageId: "p1", igUserId: "ig-p1" }),
        expect.objectContaining({ pageId: "p2", igUserId: "ig-p2" }),
      ]) })
    );
    expect(res.headers.get("location")).toBe("http://localhost/login/select");
  });

  it("redirects with the error message when an unexpected error is thrown", async () => {
    sessionMock.getOAuthState.mockReturnValue("state-1");
    facebookMock.exchangeCodeForToken.mockRejectedValue(new Error("graph_down"));

    const res = await callbackGET(
      new NextRequest("http://localhost/api/auth/facebook/callback?code=abc&state=state-1")
    );

    expect(res.headers.get("location")).toBe("http://localhost/login?error=graph_down");
  });
});

describe("POST /api/auth/facebook/select", () => {
  function formRequest(igUserId?: string) {
    const form = new FormData();
    if (igUserId !== undefined) form.set("igUserId", igUserId);
    return new NextRequest("http://localhost/api/auth/facebook/select", { method: "POST", body: form });
  }

  it("redirects with session_expired when there is no pending connection", async () => {
    sessionMock.getPendingConnection.mockResolvedValue(null);

    const res = await selectPOST(formRequest("ig-1"));

    expect(res.headers.get("location")).toBe("http://localhost/login?error=session_expired");
  });

  it("redirects with session_expired when igUserId is missing from the form", async () => {
    sessionMock.getPendingConnection.mockResolvedValue({
      fbUserId: "fb-1",
      userAccessToken: "long",
      userTokenExpiresIn: 5184000,
      candidates: [],
    });

    const res = await selectPOST(formRequest());

    expect(res.headers.get("location")).toBe("http://localhost/login?error=session_expired");
  });

  it("redirects with invalid_selection when the chosen igUserId is not among the candidates", async () => {
    sessionMock.getPendingConnection.mockResolvedValue({
      fbUserId: "fb-1",
      userAccessToken: "long",
      userTokenExpiresIn: 5184000,
      candidates: [{ pageId: "p1", pageName: "Page 1", pageAccessToken: "pt1", igUserId: "ig-1", igUsername: "u1" }],
    });

    const res = await selectPOST(formRequest("ig-does-not-exist"));

    expect(connectMock.finalizeConnection).not.toHaveBeenCalled();
    expect(res.headers.get("location")).toBe("http://localhost/login?error=invalid_selection");
  });

  it("finalizes the connection for the chosen candidate and redirects to /calendar", async () => {
    sessionMock.getPendingConnection.mockResolvedValue({
      fbUserId: "fb-1",
      userAccessToken: "long",
      userTokenExpiresIn: 5184000,
      candidates: [
        { pageId: "p1", pageName: "Page 1", pageAccessToken: "pt1", igUserId: "ig-1", igUsername: "u1" },
        { pageId: "p2", pageName: "Page 2", pageAccessToken: "pt2", igUserId: "ig-2", igUsername: "u2" },
      ],
    });

    const res = await selectPOST(formRequest("ig-2"));

    expect(connectMock.finalizeConnection).toHaveBeenCalledWith({
      fbUserId: "fb-1",
      userAccessToken: "long",
      userTokenExpiresIn: 5184000,
      pageId: "p2",
      pageName: "Page 2",
      pageAccessToken: "pt2",
      igUserId: "ig-2",
      igUsername: "u2",
    });
    expect(sessionMock.clearPendingConnection).toHaveBeenCalledOnce();
    expect(res.headers.get("location")).toBe("http://localhost/calendar");
  });
});
