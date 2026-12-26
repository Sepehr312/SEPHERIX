import {
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type SelectHTMLAttributes,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { LoaderCircle, X, Search } from "lucide-react";
import "@fontsource-variable/vazirmatn";
import "@fontsource-variable/inter";
import "./tokens.css";
import "./components.css";

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  loading?: boolean;
};

function Button({
  variant,
  loading,
  disabled,
  children,
  className = "",
  type = "button",
  ...props
}: ButtonProps & { variant: string }) {
  return (
    <button
      {...props}
      type={type}
      className={`ds-button ds-${variant} ${className}`}
      disabled={disabled || loading}
      aria-busy={loading}
    >
      {loading && <LoaderCircle aria-hidden="true" className="ds-spin" />}
      {children}
    </button>
  );
}

export function PrimaryButton(props: ButtonProps) {
  return <Button {...props} variant="primary" />;
}
export function SecondaryButton(props: ButtonProps) {
  return <Button {...props} variant="secondary" />;
}
export function IconButton(props: ButtonProps & { "aria-label": string }) {
  return <Button {...props} variant="icon-button" />;
}

export function GlassCard({
  className = "",
  ...props
}: HTMLAttributes<HTMLElement>) {
  return (
    <article {...props} className={`ds-glass ds-panel ds-card ${className}`} />
  );
}

export function GlassPanel({
  className = "",
  ...props
}: HTMLAttributes<HTMLElement>) {
  return <section {...props} className={`ds-glass ds-panel ${className}`} />;
}

type FieldProps = { label: ReactNode; error?: string; hint?: string };
type InputProps = FieldProps & InputHTMLAttributes<HTMLInputElement>;

function Field({
  label,
  error,
  hint,
  id,
  children,
}: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="ds-field">
      <label htmlFor={id}>{label}</label>
      {children}
      {(error || hint) && (
        <small
          id={`${id}-message`}
          className={error ? "ds-error-text" : undefined}
        >
          {error || hint}
        </small>
      )}
    </div>
  );
}

function Input({
  label,
  error,
  hint,
  id,
  type = "text",
  ...props
}: InputProps) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <Field label={label} error={error} hint={hint} id={fieldId}>
      <div className="ds-input-wrap">
        {type === "search" && <Search aria-hidden="true" />}
        <input
          {...props}
          id={fieldId}
          type={type}
          className="ds-input"
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={
            [props["aria-describedby"], (error || hint) && `${fieldId}-message`]
              .filter(Boolean)
              .join(" ") || undefined
          }
        />
      </div>
    </Field>
  );
}

export function TextInput(props: InputProps) {
  return <Input {...props} />;
}
export function SearchInput(props: Omit<InputProps, "type">) {
  return <Input {...props} type="search" />;
}

export function Select({
  label,
  error,
  hint,
  id,
  children,
  ...props
}: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  const generated = useId();
  const fieldId = id ?? generated;
  return (
    <Field label={label} error={error} hint={hint} id={fieldId}>
      <select
        {...props}
        id={fieldId}
        className="ds-input"
        aria-invalid={error ? true : props["aria-invalid"]}
        aria-describedby={
          [props["aria-describedby"], (error || hint) && `${fieldId}-message`]
            .filter(Boolean)
            .join(" ") || undefined
        }
      >
        {children}
      </select>
    </Field>
  );
}

type ChoiceProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
};

function Choice({
  label,
  kind,
  ...props
}: ChoiceProps & { kind: "checkbox" | "radio" | "switch" }) {
  return (
    <label className="ds-option">
      <input
        {...props}
        type={kind === "radio" ? "radio" : "checkbox"}
        role={kind === "switch" ? "switch" : undefined}
      />
      {label}
    </label>
  );
}
export function Checkbox(props: ChoiceProps) {
  return <Choice {...props} kind="checkbox" />;
}
export function Radio(props: ChoiceProps) {
  return <Choice {...props} kind="radio" />;
}
export function Switch(props: ChoiceProps) {
  return <Choice {...props} kind="switch" />;
}

export function Badge({ children }: { children: ReactNode }) {
  return <span className="ds-badge">{children}</span>;
}
export function Header({ children }: { children: ReactNode }) {
  return <header className="ds-header">{children}</header>;
}

export function BottomNavigation({
  label,
  items,
}: {
  label: string;
  items: readonly {
    label: string;
    icon: ReactNode;
    href: string;
    current?: boolean;
  }[];
}) {
  return (
    <nav className="ds-glass ds-bottom-nav" aria-label={label}>
      {items.map((item) => (
        <a
          key={item.href}
          href={item.href}
          aria-current={item.current ? "location" : undefined}
        >
          {item.icon}
          {item.label}
        </a>
      ))}
    </nav>
  );
}

type Tab = {
  id: string;
  label: string;
  content: ReactNode;
  disabled?: boolean;
};
export function Tabs({
  label,
  items,
  active,
  onChange,
}: {
  label: string;
  items: readonly Tab[];
  active: string;
  onChange: (id: string) => void;
}) {
  const prefix = useId();
  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className="ds-tabs"
        onKeyDown={(event) => {
          const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
          if (!keys.includes(event.key)) return;
          const available = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              "button:enabled",
            ),
          );
          if (!available.length) return;
          const index = available.findIndex((tab) => tab === event.target);
          const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
          const step = (event.key === "ArrowLeft") === rtl ? 1 : -1;
          const next =
            event.key === "Home"
              ? 0
              : event.key === "End"
                ? available.length - 1
                : (index + step + available.length) % available.length;
          event.preventDefault();
          available[next]?.focus();
          available[next]?.click();
        }}
      >
        {items.map((item) => (
          <SecondaryButton
            key={item.id}
            id={`${prefix}-tab-${item.id}`}
            role="tab"
            disabled={item.disabled}
            aria-selected={active === item.id}
            tabIndex={active === item.id ? 0 : -1}
            aria-controls={`${prefix}-panel-${item.id}`}
            onClick={() => onChange(item.id)}
          >
            {item.label}
          </SecondaryButton>
        ))}
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          id={`${prefix}-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`${prefix}-tab-${item.id}`}
          hidden={active !== item.id}
          tabIndex={0}
        >
          {item.content}
        </div>
      ))}
    </>
  );
}

type OverlayProps = {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
};
function Overlay({
  open,
  title,
  onClose,
  children,
  sheet,
}: OverlayProps & { sheet?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    if (!dialog || !open) return;
    dialog.showModal();
    return () => {
      dialog.close();
    };
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className={`ds-glass ds-panel ds-dialog ${sheet ? "ds-sheet" : ""}`}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
    >
      <div className="ds-dialog-heading">
        <h2 id={titleId}>{title}</h2>
        <IconButton aria-label="بستن" onClick={onClose}>
          <X aria-hidden="true" />
        </IconButton>
      </div>
      {children}
    </dialog>
  );
}
export function Modal(props: OverlayProps) {
  return <Overlay {...props} />;
}
export function BottomSheet(props: OverlayProps) {
  return <Overlay {...props} sheet />;
}

export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss?: () => void;
}) {
  return (
    <div className={message ? "ds-glass ds-toast" : undefined}>
      <div role="status">{message}</div>
      {message && onDismiss && (
        <IconButton aria-label="بستن اعلان" onClick={onDismiss}>
          <X aria-hidden="true" />
        </IconButton>
      )}
    </div>
  );
}
export function ProgressIndicator({
  label,
  value,
  max = 100,
}: {
  label: string;
  value?: number;
  max?: number;
}) {
  return (
    <label className="ds-progress">
      {label}
      <progress value={value} max={max} />
    </label>
  );
}
export function Skeleton() {
  return <span className="ds-skeleton" aria-hidden="true" />;
}

type StateProps = { title: string; children: ReactNode; action?: ReactNode };
export function EmptyState({
  title,
  children,
  action,
  heading: Heading = "h3",
}: StateProps & { heading?: "h2" | "h3" }) {
  return (
    <div className="ds-state">
      <Heading>{title}</Heading>
      <div>{children}</div>
      {action}
    </div>
  );
}
export function ErrorState({ title, children, action }: StateProps) {
  return (
    <div className="ds-state ds-error-state">
      <div role="alert">
        <h3>{title}</h3>
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}
