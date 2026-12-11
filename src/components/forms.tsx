"use client";
import {
  useActionState,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { Button } from "./ui/button";
import { Check, Copy, LoaderCircle, Share2 } from "lucide-react";
import { authAction, mutate, type Answer } from "@/server/actions";

export function ActionForm({
  children,
  op,
  tree,
  label = "Lưu thay đổi",
  action = mutate,
  confirm,
  className,
  dirtyCheck = false,
  onSuccess,
}: {
  children: React.ReactNode;
  op?: string;
  tree?: string;
  label?: string;
  action?: (state: Answer, form: FormData) => Promise<Answer>;
  confirm?: string;
  className?: string;
  dirtyCheck?: boolean;
  onSuccess?: () => void;
}) {
  const [state, submit, pending] = useActionState(action, {});
  const [dirty, setDirty] = useState(false);
  useEffect(() => {
    if (state.message && !pending) onSuccess?.();
  }, [state.message, pending, onSuccess]);
  useEffect(() => {
    if (!dirtyCheck || !dirty || pending || state.message) return;
    function prevent(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    function beforeNavigate(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.shiftKey
      )
        return;
      const link =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(link instanceof HTMLAnchorElement) ||
        link.target ||
        link.hasAttribute("download")
      )
        return;
      const destination = new URL(link.href);
      if (
        destination.origin !== location.origin ||
        (destination.pathname === location.pathname &&
          destination.search === location.search)
      )
        return;
      if (!window.confirm("Bạn có thay đổi chưa lưu. Rời khỏi trang này?")) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    window.addEventListener("beforeunload", prevent);
    document.addEventListener("click", beforeNavigate, true);
    return () => {
      window.removeEventListener("beforeunload", prevent);
      document.removeEventListener("click", beforeNavigate, true);
    };
  }, [dirtyCheck, dirty, pending, state.message]);
  return (
    <form
      action={submit}
      className={className ?? "form-stack"}
      onChange={() => setDirty(true)}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) event.preventDefault();
      }}
    >
      {op && <input type="hidden" name="op" value={op} />}
      {tree && <input type="hidden" name="tree_id" value={tree} />}
      {children}
      {state.error && (
        <p className="notice error" role="alert">
          {state.error}
        </p>
      )}
      {state.message && (
        <p className="notice success" role="status">
          {state.message}
        </p>
      )}
      {state.link && <CopyLink link={state.link} />}
      <div>
        <Button disabled={pending}>
          {pending && <LoaderCircle className="spin" size={16} />}{" "}
          {pending ? "Đang xử lý…" : label}
        </Button>
      </div>
    </form>
  );
}
const noSubscription = () => () => undefined;
function CopyLink({ link }: { link: string }) {
  const [copied, setCopied] = useState(false);
  const canShare = useSyncExternalStore(
    noSubscription,
    () => typeof navigator.share === "function",
    () => false,
  );
  return (
    <div className="form-stack">
      <label htmlFor="invite-link">Liên kết lời mời</label>
      <div className="copy-link">
        <input
          id="invite-link"
          readOnly
          value={link}
          onFocus={(e) => e.target.select()}
        />
        <button
          type="button"
          className="button secondary"
          onClick={async () => {
            await navigator.clipboard.writeText(link);
            setCopied(true);
          }}
        >
          {copied ? <Check size={16} /> : <Copy size={16} />}
          {copied ? "Đã chép" : "Sao chép"}
        </button>
        {canShare && (
          <button
            type="button"
            className="button secondary"
            aria-label="Chia sẻ"
            onClick={() =>
              navigator
                .share({
                  title: "Lời mời vào gia phả",
                  text: "Mời bạn xem gia phả dòng họ. Bấm liên kết để tạo tài khoản và vào xem:",
                  url: link,
                })
                .catch(() => undefined)
            }
          >
            <Share2 size={16} />
          </button>
        )}
      </div>
    </div>
  );
}
export function AuthForm({
  mode,
  invite,
}: {
  mode: string;
  invite?: string | null;
}) {
  return (
    <ActionForm
      action={authAction}
      label={
        mode === "register"
          ? "Đăng ký"
          : mode === "reset"
            ? "Gửi liên kết"
            : mode === "password"
              ? "Đổi mật khẩu"
              : "Đăng nhập"
      }
    >
      <input type="hidden" name="mode" value={mode} />
      {invite && <input type="hidden" name="invite" value={invite} />}
      {mode === "register" && (
        <label>
          Họ và tên
          <input
            name="full_name"
            required
            autoComplete="name"
            maxLength={150}
          />
        </label>
      )}
      {mode !== "password" && (
        <label>
          Email
          <input
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="ban@example.com"
          />
        </label>
      )}
      {mode !== "reset" && (
        <label>
          Mật khẩu
          <input
            name="password"
            type="password"
            minLength={8}
            maxLength={72}
            required
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
          />
        </label>
      )}
    </ActionForm>
  );
}
