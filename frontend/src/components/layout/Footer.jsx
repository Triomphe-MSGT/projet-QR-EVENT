import { Link } from "react-router-dom";
import { HomeLogo } from "./Navbar";

/** Pied de page sobre, affiché sur ordinateur uniquement. */
const Footer = () => (
  <footer className="mt-20 hidden border-t border-ink-100 md:block">
    <div className="page flex flex-col gap-6 py-10 md:flex-row md:items-center md:justify-between">
      <div className="space-y-2">
        <HomeLogo />
        <p className="max-w-xs text-sm text-ink-500">Découvrez, réservez et entrez aux événements avec un simple QR code.</p>
      </div>
      <nav className="flex gap-6 text-sm text-ink-500">
        <Link to="/events" className="hover:text-ink-900">Explorer</Link>
        <Link to="/qrevent_help" className="hover:text-ink-900">Aide</Link>
        <Link to="/createevent" className="hover:text-ink-900">Organiser</Link>
      </nav>
      <p className="text-sm text-ink-400">© {new Date().getFullYear()} QR-Event</p>
    </div>
  </footer>
);

export default Footer;
