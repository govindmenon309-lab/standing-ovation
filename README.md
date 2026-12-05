# Standing Ovation

Team year-end awards night: nominate, vote anonymously, dramatic reveal, printable certificates.

Static site (index.html) backed by Supabase (anonymous guest auth, row-level security).
Only the publishable key is in the page. Never commit the Supabase secret key or database password.

Host opens the site and signs up; share the generated guest link (?e=...) with the team.
