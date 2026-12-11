
import './Login.css'

function Login({
  username,
  setUsername,
  password,
  setPassword,
  error,
  onSubmit,
  onBack,
}) {
  return (
    <main className="login-page">
      <section className="login-card">
        <div className="login-brand">
          <img
            src="/laporpak-logo-transparent.webp"
            alt="Logo LaporPak"
            className="login-brand-logo"
          />
        </div>

        <div className="login-heading">
          <h1>Masuk ke akun</h1>
          <p className="login-description">
            Masuk untuk mengelola laporan fasilitas kampus.
          </p>
        </div>

        <form onSubmit={onSubmit} className="login-form">
          <div className="login-field">
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="Masukkan username"
              autoComplete="username"
              required
            />
          </div>

          <div className="login-field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Masukkan password"
              autoComplete="current-password"
              required
            />
          </div>

          {error && <p className="error-message">{error}</p>}

          <button type="submit" className="login-button">
            Masuk ke Dashboard
            <span aria-hidden="true"></span>
          </button>
        </form>

        <div className="login-footer">
          <button
            type="button"
            className="login-back-button"
            onClick={onBack}
          >
            Kembali ke Beranda
          </button>
        </div>
      </section>
    </main>
  )
}

export default Login
