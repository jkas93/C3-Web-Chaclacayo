import { Link, useInRouterContext, type LinkProps } from 'react-router-dom';

/**
 * SafeRouterLink — Usa <Link> cuando existe un contexto de Router activo y hace
 * fallback a <a> en pruebas unitarias aisladas sin MemoryRouter.
 */
export const SafeRouterLink = ({ to, children, ...rest }: LinkProps) => {
  const inRouter = useInRouterContext();
  if (inRouter) {
    return (
      <Link to={to} {...rest}>
        {children}
      </Link>
    );
  }
  const href = typeof to === 'string' ? to : to.pathname || '#';
  return (
    <a href={href} {...rest}>
      {children}
    </a>
  );
};
