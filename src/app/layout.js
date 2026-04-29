import './globals.css';

export const metadata = {
  title: 'CRM Grid',
  description: 'Modern CRM platform for managing leads, pipelines, and teams',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
