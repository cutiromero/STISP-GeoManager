import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { App as AntApp, ConfigProvider } from "antd";
import zhCN from "antd/locale/zh_CN";
import { StrictMode, type ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  ShareCheckResponse,
  ShareInvitation,
} from "../api/generated/types.gen";
import { ApiError } from "../api/client";
import { workspaceInventoryChangedEvent } from "../workspace/workspaceSync";
import InvitationCenter from "./InvitationCenter";
import ShareButton from "./ShareButton";
import {
  shareCheck,
  shareInvitation,
  shareList,
  shareTarget,
} from "./sharingTestFixtures";

const mocks = vi.hoisted(() => ({
  check: vi.fn(),
  invite: vi.fn(),
  list: vi.fn(),
  respond: vi.fn(),
  read: vi.fn(),
  open: vi.fn(),
  choose: vi.fn(),
}));
vi.mock("../api/sharing", () => ({ sharingApi: mocks }));
vi.mock("../contexts/AppContext", () => ({
  useAppContext: () => ({ user: { id: 1 } }),
}));
vi.mock("../projects/ProjectContext", () => ({
  useProjectContext: () => ({ current: "1", choose: mocks.choose }),
}));

function Location() {
  const location = useLocation();
  return (
    <span
      data-testid="location"
      data-shared-workspace-open={location.state?.sharedWorkspaceOpen}
    >
      {location.pathname}
      {location.search}
    </span>
  );
}
function show(children: ReactNode, strict = false) {
  const content = (
    <ConfigProvider locale={zhCN}>
      <AntApp>
        <MemoryRouter initialEntries={["/map"]}>
          <div>原页面仍可操作</div>
          {children}
          <Location />
        </MemoryRouter>
      </AntApp>
    </ConfigProvider>
  );
  return render(strict ? <StrictMode>{content}</StrictMode> : content);
}
function defer<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
async function openShare() {
  fireEvent.click(screen.getByRole("button", { name: "分享地质成果工程" }));
  return screen.findByRole("textbox", { name: "接收方用户名" });
}

beforeEach(() => {
  vi.resetAllMocks();
  mocks.list.mockResolvedValue(shareList());
  mocks.check.mockResolvedValue(shareCheck());
  mocks.invite.mockResolvedValue(shareInvitation());
  mocks.open.mockResolvedValue({ target: shareTarget() });
});

it("keeps a first inbox request visibly loading when the bell opens", async () => {
  const pending = defer<ReturnType<typeof shareList>>();
  mocks.list.mockImplementation((box) =>
    box === "received" ? pending.promise : Promise.resolve(shareList()),
  );
  show(<InvitationCenter />);
  fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
  expect(await screen.findByText("正在读取分享通知…")).toBeVisible();
  expect(screen.queryByText("暂无分享邀请")).not.toBeInTheDocument();
  expect(
    mocks.list.mock.calls.filter(([box]) => box === "received"),
  ).toHaveLength(1);
  pending.resolve(shareList([shareInvitation()]));
  expect(await screen.findByText("地质成果工程")).toBeVisible();
});

it("shows the requested page loading instead of the previous page's invitations", async () => {
  const next = defer<ReturnType<typeof shareList>>();
  mocks.list.mockImplementation((box, offset) => {
    if (box === "sent") return Promise.resolve(shareList());
    if (offset === 12) return next.promise;
    return Promise.resolve({ ...shareList([shareInvitation()]), total: 13 });
  });
  show(<InvitationCenter />);
  fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
  expect(await screen.findByText("地质成果工程")).toBeVisible();
  fireEvent.click(screen.getByTitle("2"));
  expect(await screen.findByText("正在读取分享通知…")).toBeVisible();
  expect(screen.queryByText("地质成果工程")).not.toBeInTheDocument();
  next.resolve({
    ...shareList([
      shareInvitation({ id: 31, target: shareTarget({ name: "第二页工程" }) }),
    ]),
    offset: 12,
    total: 13,
  });
  expect(await screen.findByText("第二页工程")).toBeVisible();
});

it("marks each intentional open of the same shared workspace as a new navigation", async () => {
  const accepted = shareInvitation({ status: "accepted", canRespond: false });
  mocks.list.mockImplementation(async (box) =>
    shareList(box === "received" ? [accepted] : []),
  );
  show(<InvitationCenter />);
  async function openSharedWorkspace() {
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    fireEvent.click(await screen.findByRole("button", { name: "打开" }));
  }
  await openSharedWorkspace();
  const location = screen.getByTestId("location");
  await waitFor(() =>
    expect(location.dataset.sharedWorkspaceOpen).toBeTruthy(),
  );
  const firstOpen = location.dataset.sharedWorkspaceOpen;
  await openSharedWorkspace();
  await waitFor(() =>
    expect(location.dataset.sharedWorkspaceOpen).not.toBe(firstOpen),
  );
  expect(mocks.open).toHaveBeenCalledTimes(2);
});

describe("exact username invitation", () => {
  it("requires verification, invalidates it on edits, and prevents duplicate sends", async () => {
    const send = defer<ShareInvitation>();
    mocks.invite.mockReturnValue(send.promise);
    show(
      <ShareButton kind="workspace" objectId={17} name="地质成果工程" />,
      true,
    );
    const input = await openShare();
    const sendButton = screen.getByRole("button", { name: "发送邀请" });
    expect(sendButton).toBeDisabled();
    fireEvent.change(input, { target: { value: "  researcher  " } });
    fireEvent.click(screen.getByRole("button", { name: "核验" }));
    await waitFor(() => expect(sendButton).toBeEnabled());
    expect(mocks.check).toHaveBeenCalledWith("workspace", 17, "researcher");
    fireEvent.change(input, { target: { value: "second" } });
    expect(sendButton).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "核验" }));
    await waitFor(() => expect(sendButton).toBeEnabled());
    fireEvent.click(sendButton);
    fireEvent.click(sendButton);
    expect(mocks.invite).toHaveBeenCalledOnce();
    expect(mocks.invite).toHaveBeenCalledWith(
      "workspace",
      17,
      "second",
      expect.any(String),
    );
    send.resolve(shareInvitation());
    expect(await screen.findByText(/邀请已发给 科研用户/)).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("ignores an old verification when the username has changed", async () => {
    const check = defer<ShareCheckResponse>();
    mocks.check.mockReturnValueOnce(check.promise);
    show(<ShareButton kind="workspace" objectId={17} name="地质成果工程" />);
    const input = await openShare();
    fireEvent.change(input, { target: { value: "old" } });
    fireEvent.click(screen.getByRole("button", { name: "核验" }));
    fireEvent.change(input, { target: { value: "new" } });
    check.resolve(shareCheck("old"));
    await waitFor(() => expect(mocks.check).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: "发送邀请" })).toBeDisabled();
    expect(mocks.invite).not.toHaveBeenCalled();
  });

  it("shows an ineligible reason and keeps sending disabled", async () => {
    mocks.check.mockResolvedValue({
      eligible: false,
      detail: "接收方没有这个项目的查看权限",
    });
    show(<ShareButton kind="workspace" objectId={17} name="地质成果工程" />);
    const input = await openShare();
    fireEvent.change(input, { target: { value: "visitor" } });
    fireEvent.click(screen.getByRole("button", { name: "核验" }));
    expect(
      await screen.findByText("接收方没有这个项目的查看权限"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "发送邀请" })).toBeDisabled();
  });
});

describe("invitation notification center", () => {
  it.each(["malformed", "404"])(
    "keeps the original page usable after %s without a popup",
    async (mode) => {
      if (mode === "malformed") mocks.list.mockResolvedValue({ canChat: true });
      else mocks.list.mockRejectedValue(new Error("分享服务暂不可用（404）"));
      show(<InvitationCenter />);
      await waitFor(() => expect(mocks.list).toHaveBeenCalledTimes(2));
      expect(screen.getByText("原页面仍可操作")).toBeVisible();
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
      expect(document.querySelector(".ant-message-notice")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
      const drawer = await screen.findByRole("dialog");
      const error =
        mode === "malformed"
          ? "分享服务返回内容不完整，请稍后重试"
          : "分享服务暂不可用（404）";
      expect(await within(drawer).findByText(error)).toBeInTheDocument();
      expect(screen.getByText("原页面仍可操作")).toBeVisible();
    },
  );

  it("rejects without opening or granting an entry, and prevents duplicate responses", async () => {
    let invitation = shareInvitation();
    const decision = defer<ShareInvitation>();
    mocks.list.mockImplementation((box: string) =>
      Promise.resolve(shareList(box === "received" ? [invitation] : [])),
    );
    mocks.respond.mockReturnValue(decision.promise);
    show(<InvitationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    const reject = await screen.findByRole("button", { name: "拒绝" });
    fireEvent.click(reject);
    fireEvent.click(reject);
    expect(mocks.respond).toHaveBeenCalledOnce();
    expect(mocks.respond).toHaveBeenCalledWith(
      23,
      "reject",
      expect.any(String),
    );
    invitation = shareInvitation({
      status: "rejected",
      canRespond: false,
      detail: "已拒绝",
    });
    decision.resolve(invitation);
    await waitFor(() =>
      expect(
        screen.queryByRole("button", { name: "拒绝" }),
      ).not.toBeInTheDocument(),
    );
    expect(
      screen.queryByRole("button", { name: "打开" }),
    ).not.toBeInTheDocument();
    expect(mocks.open).not.toHaveBeenCalled();
  });

  it("accepts, then rechecks the actual target before opening", async () => {
    let invitation = shareInvitation();
    mocks.list.mockImplementation((box: string) =>
      Promise.resolve(shareList(box === "received" ? [invitation] : [])),
    );
    mocks.respond.mockImplementation(async () => {
      invitation = shareInvitation({
        status: "accepted",
        canRespond: false,
        detail: "接受成功",
      });
      return invitation;
    });
    const refresh = vi.fn();
    window.addEventListener(workspaceInventoryChangedEvent, refresh);
    try {
      show(<InvitationCenter />);
      fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
      fireEvent.click(await screen.findByRole("button", { name: "接受分享" }));
      const open = await screen.findByRole("button", { name: "打开" });
      expect(refresh).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({
          detail: expect.objectContaining({ kind: "workspace" }),
        }),
      );
      fireEvent.click(open);
      await waitFor(() => expect(mocks.open).toHaveBeenCalledWith(23));
      await waitFor(() =>
        expect(screen.getByTestId("location")).toHaveTextContent(
          "/map?sceneId=17",
        ),
      );
    } finally {
      window.removeEventListener(workspaceInventoryChangedEvent, refresh);
    }
  });

  it("warns when accepting an invitation cannot grant access", async () => {
    let invitation = shareInvitation();
    mocks.list.mockImplementation(async (box) =>
      shareList(box === "received" ? [invitation] : []),
    );
    mocks.respond.mockImplementation(async () => {
      invitation = shareInvitation({
        status: "unavailable",
        canRespond: false,
        detail: "邀请未能接受：工程已删除",
      });
      return invitation;
    });
    show(<InvitationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    fireEvent.click(await screen.findByRole("button", { name: "接受分享" }));
    expect(await screen.findByText("已不可用")).toBeVisible();
    const warning = await screen.findByText("邀请未能接受：工程已删除", {
      selector: ".ant-message-notice-warning .ant-message-notice-title",
    });
    await waitFor(() => expect(warning).toBeVisible());
    expect(
      screen.queryByRole("button", { name: "打开" }),
    ).not.toBeInTheDocument();
  });

  it("refreshes the inbox after opening a share that has become unavailable", async () => {
    let invitation = shareInvitation({ status: "accepted", canRespond: false });
    mocks.list.mockImplementation(async (box) =>
      shareList(box === "received" ? [invitation] : []),
    );
    mocks.open.mockImplementation(async () => {
      invitation = shareInvitation({
        status: "unavailable",
        canRespond: false,
        detail: "分享已失效：工程已删除",
      });
      throw new ApiError(invitation.detail, 403);
    });
    show(<InvitationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    fireEvent.click(await screen.findByRole("button", { name: "打开" }));
    expect(await screen.findByText("已不可用")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "打开" }),
    ).not.toBeInTheDocument();
  });

  it("shows the sender both acceptance and rejection decisions", async () => {
    mocks.list.mockImplementation((box: string) =>
      Promise.resolve(
        shareList(
          box === "sent"
            ? [
                shareInvitation({
                  id: 23,
                  status: "accepted",
                  canRespond: false,
                  detail: "科研用户接受了分享",
                }),
                shareInvitation({
                  id: 24,
                  status: "rejected",
                  canRespond: false,
                  detail: "另一用户拒绝了分享",
                }),
              ]
            : [],
        ),
      ),
    );
    show(<InvitationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    fireEvent.click(await screen.findByText("我发出的邀请"));
    expect(await screen.findByText("科研用户接受了分享")).toBeVisible();
    expect(screen.getByText("另一用户拒绝了分享")).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "接受分享" }),
    ).not.toBeInTheDocument();
  });

  it("refuses a target outside the allowed in-app routes", async () => {
    mocks.list.mockResolvedValue(
      shareList([shareInvitation({ status: "accepted", canRespond: false })]),
    );
    mocks.open.mockResolvedValue({
      target: shareTarget({ openUrl: "https://other.invalid/" }),
    });
    show(<InvitationCenter />);
    fireEvent.click(screen.getByRole("button", { name: "分享通知" }));
    fireEvent.click(await screen.findByRole("button", { name: "打开" }));
    expect(
      await screen.findByText("分享入口不可用，请联系管理员"),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent(/^\/map$/);
  });
});
