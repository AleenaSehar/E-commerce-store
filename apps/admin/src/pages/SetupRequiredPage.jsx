export default function SetupRequiredPage() {
  return (
    <main className="status-page">
      <p className="eyebrow">Configuration required</p>
      <h1>Connect the admin portal to Supabase.</h1>
      <p>
        Copy <code>apps/admin/.env.example</code> to <code>apps/admin/.env</code>
        and add the project URL and publishable key. Restart the admin server
        after saving the file.
      </p>
    </main>
  )
}
