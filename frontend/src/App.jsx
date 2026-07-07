import { useState } from "react";
import { createDeployment, getDeploymentStatus } from "./api";

const initialForm = {
  app_name: "",
  environment: "dev",
  cpu: "250m",
  memory: "256Mi",
  replica_count: 2,
  region: "us-east-1",
  domain_name: "",
  database_required: false,
};

const APP_NAME_PATTERN = /^[a-z0-9-]+$/;

export default function App() {
  const [form, setForm] = useState(initialForm);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState(null);
  const [status, setStatus] = useState(null);

  function validate() {
    const next = {};
    if (!form.app_name || !APP_NAME_PATTERN.test(form.app_name)) {
      next.app_name = "Lowercase letters, numbers, and hyphens only.";
    }
    if (form.replica_count < 1 || form.replica_count > 20) {
      next.replica_count = "Must be between 1 and 20.";
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleChange(e) {
    const { name, value, type, checked } = e.target;
    setForm((f) => ({
      ...f,
      [name]: type === "checkbox" ? checked : value,
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setResult(null);
    if (!validate()) return;

    setSubmitting(true);
    try {
      const payload = { ...form, replica_count: Number(form.replica_count) };
      const data = await createDeployment(payload);
      setResult({ ok: true, message: data.message });
      pollStatus(form.app_name, form.environment);
    } catch (err) {
      setResult({ ok: false, message: err.message });
    } finally {
      setSubmitting(false);
    }
  }

  async function pollStatus(appName, environment) {
    try {
      const data = await getDeploymentStatus(appName, environment);
      setStatus(data);
    } catch {
      // Non-fatal: status polling can fail while the workflow is still queuing.
      setStatus(null);
    }
  }

  return (
    <div style={styles.page}>
      <header style={styles.header}>
        <h1 style={styles.title}>CloudForge</h1>
        <p style={styles.subtitle}>Self-service AWS + Kubernetes deployment portal</p>
      </header>

      <form onSubmit={handleSubmit} style={styles.form}>
        <Field label="Application name" error={errors.app_name}>
          <input
            name="app_name"
            value={form.app_name}
            onChange={handleChange}
            placeholder="my-payments-service"
            style={styles.input}
          />
        </Field>

        <Field label="Environment">
          <select
            name="environment"
            value={form.environment}
            onChange={handleChange}
            style={styles.input}
          >
            <option value="dev">Dev</option>
            <option value="qa">QA</option>
            <option value="prod">Prod</option>
          </select>
        </Field>

        <div style={styles.row}>
          <Field label="CPU">
            <input name="cpu" value={form.cpu} onChange={handleChange} style={styles.input} />
          </Field>
          <Field label="Memory">
            <input name="memory" value={form.memory} onChange={handleChange} style={styles.input} />
          </Field>
        </div>

        <div style={styles.row}>
          <Field label="Replica count" error={errors.replica_count}>
            <input
              type="number"
              name="replica_count"
              min={1}
              max={20}
              value={form.replica_count}
              onChange={handleChange}
              style={styles.input}
            />
          </Field>
          <Field label="Region">
            <input name="region" value={form.region} onChange={handleChange} style={styles.input} />
          </Field>
        </div>

        <Field label="Domain name (optional)">
          <input
            name="domain_name"
            value={form.domain_name}
            onChange={handleChange}
            placeholder="myapp.example.com"
            style={styles.input}
          />
        </Field>

        <label style={styles.checkboxRow}>
          <input
            type="checkbox"
            name="database_required"
            checked={form.database_required}
            onChange={handleChange}
          />
          Database required
        </label>

        <button type="submit" disabled={submitting} style={styles.button}>
          {submitting ? "Deploying…" : "Deploy"}
        </button>
      </form>

      {result && (
        <div style={result.ok ? styles.successBox : styles.errorBox}>
          {result.message}
        </div>
      )}

      {status && (
        <div style={styles.statusBox}>
          <strong>Pipeline status:</strong> {status.workflow_status}
          {status.workflow_conclusion && ` (${status.workflow_conclusion})`}
          {status.html_url && (
            <>
              {" — "}
              <a href={status.html_url} target="_blank" rel="noreferrer">
                view run
              </a>
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Field({ label, error, children }) {
  return (
    <div style={styles.field}>
      <label style={styles.label}>{label}</label>
      {children}
      {error && <span style={styles.errorText}>{error}</span>}
    </div>
  );
}

const styles = {
  page: {
    maxWidth: 520,
    margin: "0 auto",
    padding: "2rem 1rem",
    fontFamily: "system-ui, sans-serif",
  },
  header: { marginBottom: "1.5rem" },
  title: { margin: 0, fontSize: "1.8rem" },
  subtitle: { margin: 0, color: "#555" },
  form: { display: "flex", flexDirection: "column", gap: "1rem" },
  row: { display: "flex", gap: "1rem" },
  field: { display: "flex", flexDirection: "column", flex: 1, gap: "0.25rem" },
  label: { fontSize: "0.85rem", fontWeight: 600 },
  input: {
    padding: "0.5rem",
    borderRadius: 6,
    border: "1px solid #ccc",
    fontSize: "1rem",
  },
  checkboxRow: { display: "flex", alignItems: "center", gap: "0.5rem" },
  button: {
    marginTop: "0.5rem",
    padding: "0.7rem",
    borderRadius: 6,
    border: "none",
    background: "#2563eb",
    color: "white",
    fontSize: "1rem",
    cursor: "pointer",
  },
  successBox: {
    marginTop: "1rem",
    padding: "0.75rem",
    background: "#ecfdf5",
    border: "1px solid #34d399",
    borderRadius: 6,
  },
  errorBox: {
    marginTop: "1rem",
    padding: "0.75rem",
    background: "#fef2f2",
    border: "1px solid #f87171",
    borderRadius: 6,
  },
  errorText: { color: "#dc2626", fontSize: "0.8rem" },
  statusBox: {
    marginTop: "1rem",
    padding: "0.75rem",
    background: "#f3f4f6",
    borderRadius: 6,
  },
};
