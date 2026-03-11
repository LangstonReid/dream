import Link from 'next/link';

interface NavItem {
  label: string;
  href: string;
}

interface HeaderProps {
  logo?: string;
  navItems?: NavItem[];
}

const DEFAULT_NAV_ITEMS: NavItem[] = [
  { label: 'Home', href: '/' },
  { label: 'About', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export function Header({
  logo = 'Boilerplate',
  navItems = DEFAULT_NAV_ITEMS,
}: HeaderProps): React.ReactElement {
  return (
    <header className="sticky top-0 z-[100] bg-background border-b border-white/10">
      <div className="flex items-center justify-between max-w-[1200px] mx-auto px-6 py-4">
        <Link href="/" className="text-xl font-bold text-foreground no-underline">
          {logo}
        </Link>
        <nav className="flex">
          <ul className="flex gap-8 list-none m-0 p-0">
            {navItems.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="text-secondary no-underline font-medium transition-colors duration-200 hover:text-foreground"
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}
