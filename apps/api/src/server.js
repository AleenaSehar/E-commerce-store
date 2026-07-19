try {
  process.loadEnvFile()
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error
  }
}

const [{ createApp }, { env }] = await Promise.all([
  import('./app.js'),
  import('./config/env.js'),
])

const app = createApp()

app.listen(env.PORT, () => {
  console.log(`Soleil API listening on http://localhost:${env.PORT}`)
})
