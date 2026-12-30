// Rondo's own Supabase project goes here (docs/SETUP.md): dashboard, Project Settings, API keys.
// As long as the two values below say YOUR-…, the app runs as a demo with made-up people and reaches no server.
// The publishable key is meant to be public: the data is protected by the rules in the database, not by hiding it.
// Never put the secret key or the database password here. The build stops if it finds one.
window.RONDO_CONFIG = {
  supabaseUrl: "YOUR-PROJECT-URL",
  supabaseAnonKey: "YOUR-PUBLISHABLE-KEY",
  siteUrl: "",      // the website's address, for links in emails and codes. The phone apps need it.
  approveUrl: "",   // approving payments with Face ID or fingerprint (docs/SECURITY.md). Empty: only the app lock.
  assistantUrl: "", // the AI part of the assistant (docs/EXTRAS.md). Empty: only the checked answers.
  invoiceUrl: "",   // sending invoices through Mollie (docs/EXTRAS.md). Empty: print or save them as a PDF.
};
