// Vista previa estática: reemplaza next/link por enlaces con hash (#/ruta).
import * as React from "react";

type Props = Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { href: string };

export default function Link({ href, ...rest }: Props) {
  return <a href={`#${href}`} {...rest} />;
}
