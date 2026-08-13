export default function PasswordField({ autoComplete, label, name, onChange, show, toggleShow, value }) {
  return (
    <label>{label} <span className="required-mark">*</span>
      <span className="password-field">
        <input required minLength="8" name={name} type={show ? 'text' : 'password'} autoComplete={autoComplete} value={value} onChange={onChange} />
        <button aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show} className="password-toggle" type="button" onClick={toggleShow}>
          <svg aria-hidden="true" fill="none" height="18" viewBox="0 0 24 24" width="18">
            <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" stroke="currentColor" strokeWidth="1.8" />
            <circle cx="12" cy="12" r="2.6" stroke="currentColor" strokeWidth="1.8" />
            {!show && <path d="m4 4 16 16" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8" />}
          </svg>
        </button>
      </span>
    </label>
  )
}
