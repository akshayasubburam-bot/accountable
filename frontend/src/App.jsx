import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BrowserRouter,
  Link,
  NavLink,
  Route,
  Routes,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCorners,
  useDroppable,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api, json } from "./api";
import {
  DEFAULT_PROBABILITY,
  STAGES,
  formatMoney,
  isLate,
  openValue,
  weightedRevenue,
} from "./logic";
import "./styles.css";

const colors = [
  "#06b98c",
  "#e5ab25",
  "#e77c5d",
  "#118ab2",
  "#08785d",
  "#bd5064",
];
const today = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const prettyDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric", year: "numeric" },
      )
    : "No date";
const shortDate = (value) =>
  value
    ? new Date(`${String(value).slice(0, 10)}T00:00:00`).toLocaleDateString(
        "en-US",
        { month: "short", day: "numeric" },
      )
    : "";

function useLoad(path) {
  const [value, setValue] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const reload = useCallback(() => setRevision((v) => v + 1), []);
  useEffect(() => {
    let alive = true;
    api(path)
      .then((data) => {
        if (alive) {
          setValue(data);
          setError("");
        }
      })
      .catch((e) => {
        if (alive) setError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [path, revision]);
  return { value, error, reload };
}

function Shell() {
  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/">
          <span className="brand-mark">a</span>Accountable
        </Link>
        <nav aria-label="Main navigation">
          <NavLink end to="/">
            Dashboard
          </NavLink>
          <NavLink to="/organizations">Organizations</NavLink>
          <NavLink to="/contacts">Contacts</NavLink>
          <NavLink to="/deals">Deals</NavLink>
          <NavLink to="/pipeline">Pipeline</NavLink>
          <span className="nav-section">Personal</span>
          <a className="settings-link" href="#settings">
            Settings
          </a>
        </nav>
        <div className="sidebar-foot">
          <span className="avatar">JM</span>
          <span>
            <b>Jordan Miller</b>
            <small>Sales workspace</small>
          </span>
        </div>
      </aside>
      <main className="main-content">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route
            path="/organizations"
            element={<RecordsPage kind="organizations" />}
          />
          <Route path="/contacts" element={<RecordsPage kind="contacts" />} />
          <Route path="/deals" element={<RecordsPage kind="deals" />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route
            path="/organizations/:id"
            element={<Detail kind="organizations" />}
          />
          <Route path="/contacts/:id" element={<Detail kind="contacts" />} />
          <Route path="/deals/:id" element={<Detail kind="deals" />} />
          <Route
            path="*"
            element={
              <div className="empty-state">
                <h2>Page not found</h2>
                <Link to="/">Return to dashboard</Link>
              </div>
            }
          />
        </Routes>
      </main>
    </div>
  );
}

function PageHeader({ title, subtitle, action }) {
  return (
    <header className="page-header">
      <div>
        <p className="date-line">
          {new Date().toLocaleDateString("en-US", {
            weekday: "long",
            month: "long",
            day: "numeric",
            year: "numeric",
          })}
        </p>
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}
function Stat({ label, value, note, tone = "" }) {
  return (
    <article className="stat-card">
      <span>{label}</span>
      <strong className="numeric">{value}</strong>
      <small className={tone}>{note}</small>
    </article>
  );
}
function ChartTooltip({ active, payload, label }) {
  return active && payload?.length ? (
    <div className="chart-tooltip">
      <b>{label}</b>
      <span>{formatMoney(payload[0].value)}</span>
    </div>
  ) : null;
}

function Dashboard() {
  const { value: data, error, reload } = useLoad("/dashboard");
  const { value: allDeals } = useLoad("/deals");
  const { value: people } = useLoad("/contacts");
  const { value: orgs } = useLoad("/organizations");
  if (error) return <ErrorState error={error} />;
  if (!data) return <Loading />;
  const open =
    allDeals?.filter((d) => !["Won", "Lost"].includes(d.stage)) || [];
  const byId = Object.fromEntries((people || []).map((p) => [p.id, p]));
  const organizationsById = Object.fromEntries(
    (orgs || []).map((o) => [o.id, o]),
  );
  const taskName = (activity) =>
    activity.deal_id
      ? allDeals?.find((d) => d.id === activity.deal_id)?.name
      : byId[activity.contact_id]?.name;
  return (
    <>
      <PageHeader
        title="Sales overview"
        action={
          <Link className="button primary" to="/deals?new=1">
            New deal
          </Link>
        }
      />
      <section className="dashboard-stats">
        <div className="welcome-card">
          <span>Daily focus</span>
          <h2>
            Bring the next yes
            <br />a little closer.
          </h2>
          <p>
            {data.follow_ups.length} follow-ups waiting ·{" "}
            {formatMoney(data.expected_revenue)} weighted
          </p>
        </div>
        <Stat
          label="Open pipeline"
          value={formatMoney(data.open_value)}
          note={`${open.length} active deals`}
        />
        <Stat
          label="Expected revenue"
          value={formatMoney(data.expected_revenue)}
          note="Based on close probability"
        />
        <Stat
          label="Won this month"
          value={formatMoney(data.won_this_month)}
          note={`${data.won_count_this_month} ${data.won_count_this_month === 1 ? "deal" : "deals"} · closed`}
          tone="positive"
        />
      </section>
      <section className="dashboard-charts">
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Revenue won</h2>
              <p>Past 6 months · USD</p>
            </div>
          </div>
          <div className="chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={data.monthly_won}
                margin={{ top: 12, right: 10, bottom: 0, left: -18 }}
              >
                <CartesianGrid stroke="#e7edef" vertical={false} />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#809399", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#809399", fontSize: 10 }}
                  tickFormatter={(v) => `$${Math.round(v / 1000)}k`}
                />
                <Tooltip content={<ChartTooltip />} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  stroke="#06b98c"
                  strokeWidth={3}
                  dot={{ fill: "#06b98c", r: 3 }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </article>
        <article className="panel chart-panel stage-bars-panel">
          <div className="panel-heading">
            <div>
              <h2>Pipeline value</h2>
              <p>By stage</p>
            </div>
          </div>
          <div className="stage-bars">
            {data.stage_totals.map((stage, i) => (
              <div className="stage-bar-row" key={stage.stage}>
                <span>{stage.stage}</span>
                <div>
                  <i
                    style={{
                      width: `${Math.max(5, data.stage_totals.length ? (stage.value / Math.max(...data.stage_totals.map((item) => item.value), 1)) * 100 : 0)}%`,
                      background: colors[i],
                    }}
                  />
                </div>
                <b>{formatMoney(stage.value)}</b>
              </div>
            ))}
          </div>
        </article>
        <article className="panel chart-panel">
          <div className="panel-heading">
            <div>
              <h2>Won deals</h2>
              <p>Monthly total</p>
            </div>
          </div>
          <div className="win-bars">
            {data.monthly_won.map((month, i) => (
              <div className="win-bar-wrap" key={month.month}>
                <div
                  className="win-bar"
                  style={{
                    height: `${Math.max(3, (month.revenue / Math.max(...data.monthly_won.map((item) => item.revenue), 1)) * 100)}%`,
                    background: colors[i % 3],
                  }}
                  title={`${month.month}: ${formatMoney(month.revenue)}`}
                />
                <span>{month.month}</span>
              </div>
            ))}
          </div>
        </article>
      </section>
      <section className="dashboard-lower">
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h2>Follow-ups to make</h2>
              <p>Mark done when complete</p>
            </div>
          </div>
          <div className="task-list">
            {data.follow_ups.length ? (
              data.follow_ups.slice(0, 5).map((task) => (
                <div className="task-row" key={task.id}>
                  <button
                    className="check-button"
                    aria-label={`Mark ${task.description} done`}
                    onClick={async () => {
                      await api(`/activities/${task.id}/done?done=true`, {
                        method: "PATCH",
                      });
                      reload();
                    }}
                  >
                    {""}
                  </button>
                  <div>
                    <b>{task.description}</b>
                    <small>{taskName(task) || "CRM record"}</small>
                  </div>
                  <time
                    className={task.follow_up_date < today() ? "overdue" : ""}
                  >
                    {task.follow_up_date < today()
                      ? `${shortDate(task.follow_up_date)} overdue`
                      : `${shortDate(task.follow_up_date)} ${task.follow_up_date === today() ? "Today" : ""}`}
                  </time>
                </div>
              ))
            ) : (
              <p className="quiet">You are all caught up.</p>
            )}
          </div>
        </article>
        <article className="panel">
          <div className="panel-heading">
            <div>
              <h2>Recent activity</h2>
              <p>Newest first</p>
            </div>
          </div>
          <div className="activity-list">
            {data.recent_activity.slice(0, 3).map((item, i) => (
              <div
                className="activity-row"
                key={`${item.kind}-${item.id}-${i}`}
              >
                <span className="activity-icon">
                  {item.kind === "stage" ? "Stage" : item.type}
                </span>
                <div>
                  <b>
                    {item.kind === "stage"
                      ? item.text
                      : `${item.type}: ${item.text}`}
                  </b>
                  <small>
                    {item.deal_id
                      ? allDeals?.find((d) => d.id === item.deal_id)?.name
                      : item.contact_id
                        ? byId[item.contact_id]?.name
                        : ""}{" "}
                    {item.contact_id
                      ? `at ${organizationsById[byId[item.contact_id]?.organization_id]?.name || ""}`
                      : ""}
                  </small>
                </div>
              </div>
            ))}
          </div>
        </article>
      </section>
      <section className="pipeline-preview">
        <div className="section-heading">
          <div>
            <h2>Pipeline</h2>
            <p>Deals in motion, from first conversation to close.</p>
          </div>
          <Link className="text-link" to="/pipeline">
            Open full pipeline
          </Link>
        </div>
        <PipelineBoard compact deals={open} onChange={reload} />
      </section>
    </>
  );
}

const config = {
  organizations: {
    label: "Organizations",
    singular: "organization",
    endpoint: "/organizations",
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "website", label: "Website" },
      { key: "industry", label: "Industry" },
      { key: "notes", label: "Notes", type: "textarea" },
    ],
    columns: [
      ["name", "Organization"],
      ["industry", "Industry"],
      ["website", "Website"],
    ],
    search: ["name", "industry", "website"],
  },
  contacts: {
    label: "Contacts",
    singular: "contact",
    endpoint: "/contacts",
    fields: [
      { key: "name", label: "Name", required: true },
      { key: "email", label: "Email", type: "email" },
      { key: "phone", label: "Phone" },
      { key: "job_title", label: "Job title" },
      { key: "organization_id", label: "Organization", type: "organization" },
      { key: "status", label: "Status", type: "status" },
    ],
    columns: [
      ["name", "Contact"],
      ["job_title", "Job title"],
      ["organization_name", "Organization"],
      ["status", "Status"],
    ],
    search: ["name", "email", "organization_name"],
  },
  deals: {
    label: "Deals",
    singular: "deal",
    endpoint: "/deals",
    fields: [
      { key: "name", label: "Deal name", required: true },
      {
        key: "organization_id",
        label: "Organization",
        type: "organization",
        required: true,
      },
      { key: "contact_id", label: "Main contact", type: "contact" },
      { key: "stage", label: "Stage", type: "stage" },
      {
        key: "value_usd",
        label: "Value (USD)",
        type: "number",
        min: 0,
        step: "0.01",
        required: true,
      },
      {
        key: "probability",
        label: "Close probability (%)",
        type: "number",
        min: 0,
        max: 100,
        required: true,
      },
      {
        key: "expected_close_date",
        label: "Expected close date",
        type: "date",
        required: true,
      },
    ],
    columns: [
      ["name", "Deal"],
      ["organization_name", "Organization"],
      ["stage", "Stage"],
      ["value_usd", "Value"],
      ["probability", "Probability"],
      ["expected_close_date", "Close date"],
    ],
    search: ["name", "organization_name", "contact_name"],
  },
};

function RecordsPage({ kind }) {
  const settings = config[kind];
  const params = new URLSearchParams(window.location.search);
  const { value: records, error, reload } = useLoad(settings.endpoint);
  const { value: orgs } = useLoad("/organizations");
  const { value: people } = useLoad("/contacts");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All");
  const [sort, setSort] = useState("name");
  const [direction, setDirection] = useState("asc");
  const [editing, setEditing] = useState(null);
  const [message, setMessage] = useState("");
  useEffect(() => {
    if (params.get("new")) setEditing({});
  }, []);
  const enriched = useMemo(
    () =>
      (records || []).map((record) => ({
        ...record,
        organization_name:
          record.organization_name ||
          orgs?.find((o) => o.id === record.organization_id)?.name,
        contact_name:
          record.contact_name ||
          people?.find((p) => p.id === record.contact_id)?.name,
      })),
    [records, orgs, people],
  );
  const visible = enriched
    .filter(
      (record) =>
        settings.search.some((key) =>
          String(record[key] || "")
            .toLowerCase()
            .includes(query.toLowerCase()),
        ) &&
        (kind !== "contacts" || status === "All" || record.status === status),
    )
    .sort((a, b) => {
      const av = a[sort] ?? "";
      const bv = b[sort] ?? "";
      const cmp =
        typeof av === "number" ? av - bv : String(av).localeCompare(String(bv));
      return (direction === "asc" ? cmp : -cmp) || a.id - b.id;
    });
  const save = async (values) => {
    try {
      if (editing.id)
        await api(`${settings.endpoint}/${editing.id}`, {
          method: "PUT",
          body: json(values),
        });
      else await api(settings.endpoint, { method: "POST", body: json(values) });
      setEditing(null);
      setMessage(
        `${settings.singular[0].toUpperCase()}${settings.singular.slice(1)} saved.`,
      );
      reload();
    } catch (e) {
      setMessage(e.message);
    }
  };
  const remove = async (record) => {
    const consequence =
      kind === "organizations"
        ? "Move or delete its contacts and deals first."
        : kind === "contacts"
          ? "Move or delete its deals and activities first."
          : "Delete its activities first; its stage history is removed with the deal.";
    if (!window.confirm(`Delete ${record.name}? ${consequence}`)) return;
    try {
      await api(`${settings.endpoint}/${record.id}`, { method: "DELETE" });
      reload();
      setMessage("Record deleted.");
    } catch (e) {
      setMessage(e.message);
    }
  };
  if (error) return <ErrorState error={error} />;
  return (
    <>
      <PageHeader
        title={settings.label}
        subtitle={`Keep your ${settings.label.toLowerCase()} organized and current.`}
        action={
          <button className="button primary" onClick={() => setEditing({})}>
            + Add {settings.singular}
          </button>
        }
      />
      <section className="panel table-panel">
        <div className="table-tools">
          <label className="searchbox">
            <input
              aria-label={`Search ${settings.label.toLowerCase()}`}
              placeholder={`Search ${settings.label.toLowerCase()}`}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {kind === "contacts" && (
            <label className="filter-label">
              Status{" "}
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option>All</option>
                <option>Lead</option>
                <option>Qualified</option>
                <option>Customer</option>
              </select>
            </label>
          )}
          <span className="record-count">{visible.length} records</span>
        </div>
        {message && (
          <p className="notice" role="status">
            {message}
          </p>
        )}
        {!records ? (
          <Loading />
        ) : visible.length ? (
          <div className="table-scroll">
            <table>
              <thead>
                <tr>
                  {settings.columns.map(([key, label]) => (
                    <th key={key}>
                      <button
                        className="sort-button"
                        onClick={() => {
                          setDirection(
                            sort === key && direction === "asc"
                              ? "desc"
                              : "asc",
                          );
                          setSort(key);
                        }}
                      >
                        {label}
                        {sort === key
                          ? direction === "asc"
                            ? " ascending"
                            : " descending"
                          : ""}
                      </button>
                    </th>
                  ))}
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((record) => (
                  <tr key={record.id}>
                    {settings.columns.map(([key]) => (
                      <td key={key}>
                        {key === "name" ? (
                          <Link
                            className="row-link"
                            to={`/${kind}/${record.id}`}
                          >
                            {record.name}
                          </Link>
                        ) : key === "value_usd" ? (
                          formatMoney(record[key])
                        ) : key === "probability" ? (
                          `${record[key]}%`
                        ) : key === "expected_close_date" && isLate(record) ? (
                          <span className="late-tag">
                            Overdue: {prettyDate(record[key])}
                          </span>
                        ) : key === "stage" || key === "status" ? (
                          <span className="tag">{record[key]}</span>
                        ) : key === "website" && record[key] ? (
                          <span>{record[key]}</span>
                        ) : (
                          record[key] || "-"
                        )}
                      </td>
                    ))}
                    <td>
                      <div className="row-actions">
                        <button onClick={() => setEditing(record)}>Edit</button>
                        <button
                          className="danger-text"
                          onClick={() => remove(record)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty-state">
            <h2>
              {query
                ? "No matching records"
                : `No ${settings.label.toLowerCase()} yet`}
            </h2>
            <p>
              {query
                ? "Try a different search."
                : `Add your first ${settings.singular} to get started.`}
            </p>
          </div>
        )}
      </section>
      {editing && (
        <RecordModal
          settings={settings}
          record={editing}
          organizations={orgs || []}
          people={people || []}
          onClose={() => setEditing(null)}
          onSave={save}
        />
      )}
    </>
  );
}

export function RecordModal({
  settings,
  record,
  organizations: orgs,
  people,
  onClose,
  onSave,
}) {
  const [values, setValues] = useState(() => {
    const queryStage = new URLSearchParams(window.location.search).get("stage");
    const stage =
      record.stage || (STAGES.includes(queryStage) ? queryStage : "New");
    return {
      ...record,
      stage,
      status: record.status || "Lead",
      probability: record.probability ?? DEFAULT_PROBABILITY[stage],
    };
  });
  const [error, setError] = useState("");
  function change(key, value) {
    setValues((current) => ({
      ...current,
      [key]: value,
      ...(key === "stage" && !record.id
        ? { probability: DEFAULT_PROBABILITY[value] }
        : {}),
    }));
  }
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <form
        className="modal"
        aria-label={`Save ${settings.singular}`}
        onSubmit={(e) => {
          e.preventDefault();
          setError("");
          onSave(
            Object.fromEntries(
              settings.fields.map((field) => [
                field.key,
                values[field.key] === "" ? null : values[field.key],
              ]),
            ),
          );
        }}
      >
        <div className="modal-head">
          <div>
            <p>CRM record</p>
            <h2>
              {record.id
                ? `Edit ${settings.singular}`
                : `Add ${settings.singular}`}
            </h2>
          </div>
          <button
            type="button"
            className="close-button"
            aria-label="Close"
            onClick={onClose}
          >
            Close
          </button>
        </div>
        {settings.fields.map((field) => (
          <label className="field" key={field.key}>
            {field.label}
            <FieldControl
              field={field}
              value={values[field.key]}
              organizations={orgs}
              people={people}
              onChange={(value) => change(field.key, value)}
            />
          </label>
        ))}
        {error && (
          <p role="alert" className="error-box">
            {error}
          </p>
        )}
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary" type="submit">
            Save {settings.singular}
          </button>
        </div>
      </form>
    </div>
  );
}

function FieldControl({ field, value, organizations: orgs, people, onChange }) {
  if (field.type === "textarea")
    return (
      <textarea
        required={field.required}
        value={value || ""}
        onChange={(e) => onChange(e.target.value)}
      />
    );
  if (field.type === "organization")
    return (
      <select
        required={field.required}
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">Choose organization</option>
        {orgs.map((o) => (
          <option key={o.id} value={o.id}>
            {o.name}
          </option>
        ))}
      </select>
    );
  if (field.type === "contact")
    return (
      <select
        value={value ?? ""}
        onChange={(e) =>
          onChange(e.target.value ? Number(e.target.value) : null)
        }
      >
        <option value="">No main contact</option>
        {people.map((p) => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    );
  if (field.type === "stage" || field.type === "status") {
    const options =
      field.type === "stage" ? STAGES : ["Lead", "Qualified", "Customer"];
    return (
      <select
        value={value ?? options[0]}
        onChange={(e) => onChange(e.target.value)}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    );
  }
  return (
    <input
      required={field.required}
      type={field.type || "text"}
      min={field.min}
      max={field.max}
      step={field.step}
      value={value ?? ""}
      onChange={(e) =>
        onChange(
          field.type === "number" ? Number(e.target.value) : e.target.value,
        )
      }
    />
  );
}

function Detail({ kind }) {
  const { id } = useParams();
  const {
    value: record,
    error,
    reload,
  } = useLoad(`${config[kind].endpoint}/${id}`);
  const [modal, setModal] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  if (error) return <ErrorState error={error} />;
  if (!record) return <Loading />;
  const title = record.name;
  const saveActivity = async (activity) => {
    try {
      await api("/activities", { method: "POST", body: json(activity) });
      setModal(false);
      reload();
    } catch (e) {
      setMessage(e.message);
    }
  };
  return (
    <>
      <div className="back-link">
        <Link to={`/${kind}`}>Back to {config[kind].label}</Link>
      </div>
      <PageHeader
        title={title}
        subtitle={
          kind === "organizations"
            ? [record.industry, record.website].filter(Boolean).join(" - ")
            : kind === "contacts"
              ? `${record.job_title || "Contact"} - ${record.status}`
              : `${record.stage} - ${formatMoney(record.value_usd)}`
        }
        action={
          (kind === "contacts" || kind === "deals") && (
            <button className="button primary" onClick={() => setModal(true)}>
              + Log activity
            </button>
          )
        }
      />
      {message && <p className="notice">{message}</p>}
      <div className="detail-grid">
        <section className="panel detail-card">
          <div className="panel-heading">
            <div>
              <h2>Details</h2>
              <p>Record information</p>
            </div>
          </div>
          {kind === "organizations" ? (
            <>
              <DetailField label="Industry" value={record.industry} />
              <DetailField label="Website" value={record.website} />
              <DetailField label="Notes" value={record.notes} />
              <Related
                title="Contacts"
                items={record.contacts}
                getHref={(item) => `/contacts/${item.id}`}
              />
              <Related
                title="Deals"
                items={record.deals}
                getHref={(item) => `/deals/${item.id}`}
                money
              />
            </>
          ) : kind === "contacts" ? (
            <>
              <DetailField label="Email" value={record.email} />
              <DetailField label="Phone" value={record.phone} />
              <DetailField
                label="Organization"
                value={record.organization?.name}
                href={
                  record.organization &&
                  `/organizations/${record.organization.id}`
                }
              />
              <DetailField label="Status" value={record.status} />
              <Related
                title="Deals"
                items={record.deals}
                getHref={(item) => `/deals/${item.id}`}
                money
              />
            </>
          ) : (
            <>
              <DetailField
                label="Organization"
                value={record.organization?.name}
                href={`/organizations/${record.organization_id}`}
              />
              <DetailField
                label="Main contact"
                value={record.contact?.name}
                href={record.contact && `/contacts/${record.contact.id}`}
              />
              <DetailField label="Stage" value={record.stage} />
              <DetailField
                label="Value"
                value={formatMoney(record.value_usd)}
              />
              <DetailField
                label="Close probability"
                value={`${record.probability}%`}
              />
              <DetailField
                label="Expected close"
                value={prettyDate(record.expected_close_date)}
              />
              {record.stage === "Won" && (
                <DetailField
                  label="Closed on"
                  value={prettyDate(record.actual_close_date)}
                />
              )}
            </>
          )}
        </section>
        {(kind === "contacts" || kind === "deals") && (
          <Timeline items={record.timeline || []} reload={reload} />
        )}
      </div>
      {modal && (
        <ActivityModal
          contactId={kind === "contacts" ? record.id : null}
          dealId={kind === "deals" ? record.id : null}
          onClose={() => setModal(false)}
          onSave={saveActivity}
        />
      )}
    </>
  );
}
function DetailField({ label, value, href }) {
  return (
    <div className="detail-field">
      <span>{label}</span>
      {href ? <Link to={href}>{value || " - "}</Link> : <b>{value || " - "}</b>}
    </div>
  );
}
function Related({ title, items = [], getHref, money }) {
  return (
    <div className="related-block">
      <h3>
        {title} <small>{items.length}</small>
      </h3>
      {items.length ? (
        items.map((item) => (
          <Link className="related-row" key={item.id} to={getHref(item)}>
            <span>{item.name}</span>
            {money && <small>{formatMoney(item.value_usd)}</small>}
          </Link>
        ))
      ) : (
        <p className="quiet">No {title.toLowerCase()} linked.</p>
      )}
    </div>
  );
}
function Timeline({ items, reload }) {
  const [editing, setEditing] = useState(null);
  return (
    <>
      <section className="panel timeline-panel">
        <div className="panel-heading">
          <div>
            <h2>Timeline</h2>
            <p>Newest activity first</p>
          </div>
        </div>
        {items.length ? (
          items.map((item) => (
            <div className="timeline-item" key={`${item.kind}-${item.id}`}>
              <span className="timeline-dot">
                {item.kind === "stage" ? "Stage" : item.type}
              </span>
              <div className="timeline-body">
                <b>
                  {item.kind === "stage"
                    ? item.text
                    : `${item.type}: ${item.text}`}
                </b>
                <small>
                  {new Date(item.date || item.occurred_at).toLocaleString()}
                </small>
                {item.follow_up_date && (
                  <div className="follow-status">
                    Follow-up - {prettyDate(item.follow_up_date)}{" "}
                    {item.done ? " - Done" : ""}
                    {!item.done && (
                      <button
                        onClick={async () => {
                          await api(`/activities/${item.id}/done?done=true`, {
                            method: "PATCH",
                          });
                          reload();
                        }}
                      >
                        Mark done
                      </button>
                    )}
                  </div>
                )}
                {item.kind === "activity" && (
                  <div className="activity-actions">
                    <button onClick={() => setEditing(item)}>Edit</button>
                    <button
                      className="danger-text"
                      onClick={async () => {
                        if (
                          window.confirm(
                            "Delete this activity and its follow-up?",
                          )
                        ) {
                          await api(`/activities/${item.id}`, {
                            method: "DELETE",
                          });
                          reload();
                        }
                      }}
                    >
                      Delete
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        ) : (
          <p className="quiet">
            No activity yet. Log a note, call, or email to start the timeline.
          </p>
        )}
      </section>
      {editing && (
        <ActivityModal
          initial={editing}
          contactId={editing.contact_id}
          dealId={editing.deal_id}
          onClose={() => setEditing(null)}
          onSave={async (values) => {
            await api(`/activities/${editing.id}`, {
              method: "PUT",
              body: json(values),
            });
            setEditing(null);
            reload();
          }}
        />
      )}
    </>
  );
}

function ActivityModal({ initial, contactId, dealId, onClose, onSave }) {
  const [values, setValues] = useState(() => ({
    type: initial?.type || "Note",
    description: initial?.description || "",
    occurred_at: (initial?.occurred_at || new Date().toISOString()).slice(
      0,
      16,
    ),
    follow_up_date: initial?.follow_up_date || "",
    done: initial?.done || false,
  }));
  return (
    <div className="modal-backdrop">
      <form
        className="modal"
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            ...values,
            occurred_at: new Date(values.occurred_at).toISOString(),
            follow_up_date: values.follow_up_date || null,
            contact_id: contactId,
            deal_id: dealId,
          });
        }}
      >
        <div className="modal-head">
          <div>
            <p>Timeline</p>
            <h2>{initial ? "Edit activity" : "Log an activity"}</h2>
          </div>
          <button type="button" className="close-button" onClick={onClose}>
            Close
          </button>
        </div>
        <label className="field">
          Type
          <select
            value={values.type}
            onChange={(e) => setValues({ ...values, type: e.target.value })}
          >
            <option>Note</option>
            <option>Call</option>
            <option>Email</option>
          </select>
        </label>
        <label className="field">
          What happened?
          <textarea
            required
            value={values.description}
            onChange={(e) =>
              setValues({ ...values, description: e.target.value })
            }
          />
        </label>
        <label className="field">
          When
          <input
            type="datetime-local"
            required
            value={values.occurred_at}
            onChange={(e) =>
              setValues({ ...values, occurred_at: e.target.value })
            }
          />
        </label>
        <label className="field">
          Follow-up date (optional)
          <input
            type="date"
            value={values.follow_up_date}
            onChange={(e) =>
              setValues({ ...values, follow_up_date: e.target.value })
            }
          />
        </label>
        <div className="modal-actions">
          <button type="button" className="button secondary" onClick={onClose}>
            Cancel
          </button>
          <button className="button primary">Save activity</button>
        </div>
      </form>
    </div>
  );
}

function Pipeline() {
  const { value: deals, error, reload } = useLoad("/deals");
  if (error) return <ErrorState error={error} />;
  if (!deals) return <Loading />;
  return (
    <>
      <PageHeader
        title="Sales pipeline"
        subtitle="Move deals between stages as your work progresses."
        action={
          <Link className="button primary" to="/deals?new=1">
            + Add deal
          </Link>
        }
      />
      <PipelineBoard deals={deals} onChange={reload} />
    </>
  );
}
function PipelineBoard({ deals, onChange, compact = false }) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );
  const [local, setLocal] = useState(deals);
  useEffect(() => setLocal(deals), [deals]);
  async function stageChange(id, stage) {
    await api(`/deals/${id}/stage?stage=${encodeURIComponent(stage)}`, {
      method: "PATCH",
    });
    onChange();
  }
  async function reorder(updated) {
    const positions = Object.fromEntries(
      STAGES.map((stage) => [
        stage,
        updated
          .filter((d) => d.stage === stage)
          .sort((a, b) => a.position - b.position)
          .map((d) => d.id),
      ]),
    );
    await api("/deals/order", { method: "PATCH", body: json(positions) });
    onChange();
  }
  async function onDragEnd({ active, over }) {
    if (!over || active.id === over.id) return;
    const current = [...local];
    const from = current.findIndex((d) => d.id === Number(active.id));
    const to = current.findIndex((d) => d.id === Number(over.id));
    if (from < 0) return;
    if (to >= 0 && current[from].stage === current[to].stage) {
      const group = current
        .filter((d) => d.stage === current[from].stage)
        .sort((a, b) => a.position - b.position);
      const reordered = arrayMove(
        group,
        group.findIndex((d) => d.id === Number(active.id)),
        group.findIndex((d) => d.id === Number(over.id)),
      ).map((d, index) => ({ ...d, position: index }));
      const updated = current.map(
        (d) => reordered.find((r) => r.id === d.id) || d,
      );
      setLocal(updated);
      await reorder(updated);
    } else {
      const targetStage =
        STAGES.find((stage) => `stage-${stage}` === String(over.id)) ||
        current[to]?.stage;
      if (targetStage) await stageChange(Number(active.id), targetStage);
    }
  }
  const active = local.filter((d) => !["Won", "Lost"].includes(d.stage));
  return (
    <div className={compact ? "pipeline-wrap compact" : "pipeline-wrap"}>
      <div className="pipeline-totals">
        <span>
          Open value <b>{formatMoney(openValue(active))}</b>
        </span>
        <span>
          Expected revenue <b>{formatMoney(weightedRevenue(active))}</b>
        </span>
      </div>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragEnd={onDragEnd}
      >
        <div className="pipeline-board">
          {STAGES.map((stage, index) => {
            const cards = local
              .filter((d) => d.stage === stage)
              .sort((a, b) => a.position - b.position);
            const stageOpen = cards.filter(
              (d) => !["Won", "Lost"].includes(d.stage),
            );
            return (
              <PipelineLane
                key={stage}
                stage={stage}
                index={index}
                cards={cards}
                stageOpen={stageOpen}
                onStage={stageChange}
                onMove={async (deal, delta) => {
                  const old = cards.findIndex((d) => d.id === deal.id);
                  const next = old + delta;
                  if (next < 0 || next >= cards.length) return;
                  const moved = arrayMove(cards, old, next).map((d, i) => ({
                    ...d,
                    position: i,
                  }));
                  const updated = local.map(
                    (d) => moved.find((m) => m.id === d.id) || d,
                  );
                  setLocal(updated);
                  await reorder(updated);
                }}
              />
            );
          })}
        </div>
      </DndContext>
    </div>
  );
}
function PipelineLane({ stage, index, cards, stageOpen, onStage, onMove }) {
  const { setNodeRef, isOver } = useDroppable({ id: `stage-${stage}` });
  return (
    <section
      ref={setNodeRef}
      className={`pipeline-column${isOver ? " is-over" : ""}`}
    >
      <header>
        <h2>
          <i style={{ background: colors[index] }} />
          {stage}
        </h2>
        <span>{cards.length}</span>
      </header>
      <div className="column-total">
        {["Won", "Lost"].includes(stage)
          ? "Closed history"
          : `${formatMoney(stageOpen.reduce((sum, d) => sum + Number(d.value_usd), 0))}  -  ${formatMoney(weightedRevenue(stageOpen))} expected`}
      </div>
      <SortableContext
        items={cards.map((d) => String(d.id))}
        strategy={verticalListSortingStrategy}
      >
        {cards.map((deal) => (
          <DealCard
            key={deal.id}
            deal={deal}
            onStage={onStage}
            onMove={(delta) => onMove(deal, delta)}
          />
        ))}
      </SortableContext>
      <Link
        className="column-add"
        to={`/deals?new=1&stage=${encodeURIComponent(stage)}`}
      >
        + Add deal
      </Link>
    </section>
  );
}
function DealCard({ deal, onStage, onMove }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: String(deal.id) });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.55 : 1,
  };
  return (
    <article ref={setNodeRef} style={style} className="deal-card">
      <div className="card-top">
        <button
          className="drag-handle"
          aria-label={`Drag ${deal.name}`}
          {...attributes}
          {...listeners}
        >
          ||
        </button>
        <Link to={`/deals/${deal.id}`}>
          <b>{deal.name}</b>
          <small>{deal.organization_name}</small>
        </Link>
        <span className="card-menu">
          <button
            aria-label={`Move ${deal.name} up`}
            onClick={onMove.bind(null, -1)}
          >
            U
          </button>
          <button
            aria-label={`Move ${deal.name} down`}
            onClick={onMove.bind(null, 1)}
          >
            D
          </button>
        </span>
      </div>
      <div className="deal-card-foot">
        <strong>{formatMoney(deal.value_usd)}</strong>
        <span>{deal.probability}%</span>
      </div>
      <small className={isLate(deal) ? "overdue" : "card-date"}>
        {isLate(deal) ? "Overdue - " : "Closes - "}
        {shortDate(deal.expected_close_date)}
      </small>
      <label className="stage-control">
        Change stage
        <select
          aria-label={`Change stage for ${deal.name}`}
          value={deal.stage}
          onChange={(e) => onStage(deal.id, e.target.value)}
        >
          {STAGES.map((stage) => (
            <option key={stage}>{stage}</option>
          ))}
        </select>
      </label>
    </article>
  );
}

function Loading() {
  return (
    <div className="loading" role="status">
      Loading your workspace...
    </div>
  );
}
function ErrorState({ error }) {
  return (
    <div className="error-box" role="alert">
      <b>We could not load this page.</b>
      <p>{error}</p>
      <span>Check that the local API is running, then refresh.</span>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <Shell />
    </BrowserRouter>
  );
}
