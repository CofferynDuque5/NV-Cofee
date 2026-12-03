// Vista previa estática: reemplaza next/navigation con un enrutador por hash.
import * as React from "react";

const read = () => (window.location.hash.replace(/^#/, "") || "/login").split("?")[0];

export function usePathname() {
  const [p, setP] = React.useState(read);
  React.useEffect(() => {
    const on = () => setP(read());
    window.addEventListener("hashchange", on);
    return () => window.removeEventListener("hashchange", on);
  }, []);
  return p;
}

const go = (href: string) => {
  window.location.hash = href;
  window.scrollTo(0, 0);
};

export function useRouter() {
  return React.useMemo(() => ({ push: go, replace: go, back: () => history.back(), refresh: () => {} }), []);
}

export function redirect(href: string): never {
  go(href);
  throw new Error("redirect");
}

export function notFound(): never {
  throw new Error("notFound");
}
