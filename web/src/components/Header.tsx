const NAV_ITEMS = [
  { href: '#overview', label: 'Overview' },
  { href: '#findings', label: 'Findings' },
  { href: '#sql', label: 'SQL Explorer' },
  { href: '#model', label: 'Model' },
  { href: '#try-customer', label: 'Try a Customer' },
  { href: '#simulator', label: 'Simulator' },
  { href: '#limitations', label: 'Limits & Method' },
];

const GITHUB_URL = 'https://github.com/abhitrambadiya/thehro';

export function Header() {
  return (
    <>
      <a href="#main-heading" className="skip-link visually-hidden">
        Skip to main content
      </a>
      <header className="site-header" id="overview">
        <div className="container">
          <div className="header-top">
            <div>
              <div className="header-badges">
                <span className="badge badge-sample">IBM fictional sample data</span>
                <span className="badge badge-neutral">1 quarter · California</span>
                <span className="badge badge-teal">Static client-side analytics</span>
              </div>
              <h1 id="main-heading" tabIndex={-1}>
                Telecom Churn &amp; Revenue Risk
              </h1>
              <p className="header-lead">
                With a limited retention budget, which subscribers are most likely to leave, why do
                they say they leave, and which current customers are worth a retention offer?
              </p>
            </div>
            <a
              className="github-link"
              href={GITHUB_URL}
              target="_blank"
              rel="noreferrer"
            >
              <svg
                aria-hidden="true"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2z" />
              </svg>
              <span>View on GitHub</span>
            </a>
          </div>
        </div>
      </header>
      <nav className="section-nav" aria-label="Section navigation">
        <div className="container">
          <ul>
            {NAV_ITEMS.map((item) => (
              <li key={item.href}>
                <a href={item.href}>{item.label}</a>
              </li>
            ))}
          </ul>
        </div>
      </nav>
    </>
  );
}
