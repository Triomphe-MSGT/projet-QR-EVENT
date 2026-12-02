import { Link } from "react-router-dom";
import Logo from "../../../components/ui/Logo";

/** Gabarit centré et sobre des pages de mot de passe. */
const AuthShell = ({ title, subtitle, children, footer }) => (
  <div className="aurora flex min-h-screen items-center justify-center px-5 py-10">
    <div className="w-full max-w-sm">
      <Link to="/home" className="mb-10 inline-block"><Logo size={36} /></Link>
      <h1 className="text-[32px] font-extrabold leading-tight">{title}</h1>
      {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      <div className="mt-6">{children}</div>
      {footer && <div className="mt-8 text-center text-sm text-ink-500">{footer}</div>}
    </div>
  </div>
);

export default AuthShell;
