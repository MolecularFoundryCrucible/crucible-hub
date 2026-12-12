import type { ReactNode } from "react"

import { BrandMark } from "@/components/crucible/brand-mark"
import { SignInFailureIcon } from "@/components/crucible/icons"
import { SystemStatusPopover } from "@/components/crucible/system-status-popover"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"

export function AuthPage({
  title,
  description,
  children,
  footer,
  error = false,
}: {
  title: string
  description?: string
  children: ReactNode
  footer?: ReactNode
  error?: boolean
}) {
  return (
    <main className={error ? "auth-page" : "auth-page auth-page-sign-in"}>
      <div className="auth-page-frame">
        {error ? (
          <div className="auth-page-brand">
            <BrandMark className="auth-page-mark" />
            <span className="text-brand">Crucible Hub</span>
          </div>
        ) : null}
        <Card className="auth-page-card">
          <CardHeader className="auth-page-header">
            {error ? (
              <span className="auth-page-status" aria-hidden="true">
                <SignInFailureIcon />
              </span>
            ) : null}
            <CardTitle
              className={error ? undefined : "auth-page-title"}
              render={<div />}
            >
              {!error ? <BrandMark className="auth-page-mark" /> : null}
              <h1 className="text-title-page">{title}</h1>
            </CardTitle>
            {description ? (
              <CardDescription className="text-body-prominent">
                {description}
              </CardDescription>
            ) : null}
          </CardHeader>
          <CardContent>{children}</CardContent>
          {footer ? (
            <CardFooter className="auth-page-footer">{footer}</CardFooter>
          ) : null}
        </Card>
        <div className="flex justify-center text-supporting text-muted-foreground">
          <SystemStatusPopover align="center" />
        </div>
      </div>
    </main>
  )
}
