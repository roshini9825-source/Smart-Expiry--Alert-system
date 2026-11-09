import { useEffect, useState } from 'react';

export const ROUTES = ['dashboard', 'products', 'notifications', 'calendar'];

function parse() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = hash.split('?');
  return {
    page: ROUTES.includes(path) ? path : 'dashboard',
    params: Object.fromEntries(new URLSearchParams(query)),
  };
}

export function useHashRoute() {
  const [route, setRoute] = useState(parse);
  useEffect(() => {
    const onChange = () => setRoute(parse());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

export function navigate(to) {
  window.location.hash = `#/${to}`;
}

