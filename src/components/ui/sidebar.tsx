import * as React from "react";
import { cn } from "@/lib/utils";

/* ── Sidebar ────────────────────────────────────────────── */
export interface SidebarProps extends React.HTMLAttributes<HTMLElement> {
  /** Conteúdo: logo/brand no topo. */
  header?: React.ReactNode;
  /** Conteúdo no rodapé (ex: usuário + logout). */
  footer?: React.ReactNode;
}

export const Sidebar = React.forwardRef<HTMLElement, SidebarProps>(
  ({ className, header, footer, children, ...props }, ref) => {
    return (
      <aside
        ref={ref}
        className={cn(
          "sticky top-0 flex h-dvh w-64 flex-col border-r border-white/6 bg-navy-mid",
          className,
        )}
        {...props}
      >
        {header && (
          <div className="flex items-center px-5 py-5 border-b border-white/6">
            {header}
          </div>
        )}
        <nav className="flex-1 overflow-y-auto py-4" aria-label="Navegação do projeto">
          <ul className="flex flex-col gap-0.5 px-3">{children}</ul>
        </nav>
        {footer && (
          <div className="border-t border-white/6 px-3 py-4">{footer}</div>
        )}
      </aside>
    );
  },
);
Sidebar.displayName = "Sidebar";

/* ── SidebarItem ────────────────────────────────────────── */
export interface SidebarItemProps
  extends React.AnchorHTMLAttributes<HTMLAnchorElement> {
  active?: boolean;
  icon?: React.ReactNode;
}

export const SidebarItem = React.forwardRef<HTMLAnchorElement, SidebarItemProps>(
  ({ className, active, icon, children, ...props }, ref) => {
    return (
      <li>
        <a
          ref={ref}
          aria-current={active ? "page" : undefined}
          className={cn(
            "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-normal text-gray-light transition-colors duration-200",
            "hover:bg-white/4 hover:text-base",
            active &&
              "bg-cryo-cyan/8 text-base border-l-2 border-cryo-cyan rounded-l-none pl-[10px]",
            className,
          )}
          {...props}
        >
          {icon && (
            <span
              className={cn(
                "inline-flex h-5 w-5 shrink-0 items-center justify-center",
                active ? "text-cryo-cyan" : "text-gray-mid",
              )}
              aria-hidden
            >
              {icon}
            </span>
          )}
          {children}
        </a>
      </li>
    );
  },
);
SidebarItem.displayName = "SidebarItem";
