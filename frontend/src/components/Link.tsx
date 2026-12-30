import type { MouseEvent, ReactNode } from 'react';
import { navigate } from '../lib/route';

type LinkProps = {
  href: string;
  className?: string;
  children: ReactNode;
  'aria-current'?: 'page' | undefined;
};

export function Link({ href, className, children, 'aria-current': current }: LinkProps) {
  const onClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      new URL(href, window.location.origin).origin !== window.location.origin
    ) {
      return;
    }
    event.preventDefault();
    navigate(href);
  };

  return (
    <a href={href} className={className} aria-current={current} onClick={onClick}>
      {children}
    </a>
  );
}
