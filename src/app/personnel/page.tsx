"use client";

import { useEffect, useState } from "react";
import type { FormEvent, CSSProperties } from "react";
import { supabase } from "@/lib/supabase";

type Member = {
  user_id: string;
  email: string;
  role: string;
  created_at: string;
};

const roleLabels: Record<string, string> = {
  owner: "Propriétaire",
  admin: "Administrateur",
  cashier: "Caissier",
  stock_manager: "Gestionnaire de stock",
};

export default function PersonnelPage() {
  const [companyId, setCompanyId] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [myRole, setMyRole] = useState("");
  const [members, setMembers] = useState<Member[]>([]);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState("cashier");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function request(
    method: string,
    body?: Record<string, string>
  ) {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;

    if (!token) {
      throw new Error("Session expirée. Veuillez vous reconnecter.");
    }

    const response = await fetch(
      method === "GET"
        ? `/api/personnel?companyId=${encodeURIComponent(companyId)}`
        : "/api/personnel",
      {
        method,
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.error || "Une erreur est survenue.");
    }

    return result;
  }

  async function loadMembers() {
    const result = await request("GET");
    setMembers(result.members || []);
  }

  async function initialize() {
    try {
      const { data: auth, error: authError } =
        await supabase.auth.getUser();

      if (authError || !auth.user) {
        throw new Error("Veuillez vous connecter.");
      }

      const { data: membership, error: membershipError } =
        await supabase
          .from("company_members")
          .select("company_id, role")
          .eq("user_id", auth.user.id)
          .limit(1)
          .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        throw new Error("Aucune entreprise associée à votre compte.");
      }

      setCompanyId(membership.company_id);
      setMyRole(membership.role);

      const { data: company } = await supabase
        .from("companies")
        .select("name")
        .eq("id", membership.company_id)
        .maybeSingle();

      setCompanyName(company?.name || "Mon entreprise");

      if (!["owner", "admin"].includes(membership.role)) {
        throw new Error(
          "Seuls le propriétaire et les administrateurs peuvent gérer le personnel."
        );
      }

      const { data: sessionData } =
        await supabase.auth.getSession();

      const token = sessionData.session?.access_token;

      if (!token) {
        throw new Error("Session expirée.");
      }

      const response = await fetch(
        `/api/personnel?companyId=${encodeURIComponent(membership.company_id)}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || "Erreur de chargement.");
      }

      setMembers(result.members || []);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erreur de chargement."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    initialize();
  }, []);

  async function inviteMember(e: FormEvent) {
    e.preventDefault();

    setBusy(true);
    setError("");
    setMessage("");

    try {
      await request("POST", {
        companyId,
        email: email.trim().toLowerCase(),
        role,
      });

      setMessage(`Invitation envoyée à ${email}.`);
      setEmail("");
      await loadMembers();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erreur d'invitation."
      );
    } finally {
      setBusy(false);
    }
  }

  async function changeRole(userId: string, newRole: string) {
    if (!confirm("Confirmer la modification du rôle ?")) return;

    setError("");
    setMessage("");

    try {
      await request("PATCH", {
        companyId,
        userId,
        role: newRole,
      });

      setMessage("Rôle modifié avec succès.");
      await loadMembers();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erreur de modification."
      );
    }
  }

  async function removeMember(userId: string) {
    if (!confirm("Voulez-vous vraiment révoquer l'accès de ce membre ?")) {
      return;
    }

    setError("");
    setMessage("");

    try {
      await request("DELETE", {
        companyId,
        userId,
      });

      setMessage("Accès révoqué avec succès.");
      await loadMembers();
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Erreur de suppression."
      );
    }
  }

  if (loading) {
    return <div style={styles.container}>Chargement du personnel...</div>;
  }

  if (error && !companyId) {
    return (
      <div style={styles.container}>
        <div style={styles.alert}>{error}</div>
      </div>
    );
  }

  return (
    <div style={styles.container}>
      <header style={styles.header}>
        <div>
          <div style={styles.eyebrow}>
            GESTION DES RESSOURCES HUMAINES
          </div>
          <h1 style={styles.title}>Personnel</h1>
          <p style={styles.subtitle}>
            Gérez les collaborateurs de {companyName}.
          </p>
        </div>

        <div style={styles.counter}>
          <strong style={{ fontSize: 25 }}>{members.length}</strong>
          <span>Membres</span>
        </div>
      </header>

      {message && <div style={styles.success}>{message}</div>}
      {error && <div style={styles.alert}>{error}</div>}

      <section style={styles.card}>
        <h2 style={styles.heading}>Inviter un collaborateur</h2>
        <p style={styles.description}>
          Envoyez une invitation par e-mail pour donner accès à votre entreprise.
        </p>

        <form onSubmit={inviteMember} style={styles.form}>
          <div style={styles.field}>
            <label style={styles.label}>Adresse e-mail</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="employe@exemple.com"
              style={styles.input}
            />
          </div>

          <div style={styles.field}>
            <label style={styles.label}>Rôle à attribuer</label>
            <select
              value={role}
              onChange={(e) => setRole(e.target.value)}
              style={styles.input}
            >
              {myRole === "owner" && (
                <option value="admin">Administrateur</option>
              )}
              <option value="cashier">Caissier</option>
              <option value="stock_manager">
                Gestionnaire de stock
              </option>
            </select>
          </div>

          <button disabled={busy} style={styles.button}>
            {busy ? "Envoi en cours..." : "Envoyer l'invitation"}
          </button>
        </form>
      </section>

      <section style={styles.card}>
        <h2 style={styles.heading}>Équipe de l'entreprise</h2>
        <p style={styles.description}>
          Consultez les membres et gérez leurs autorisations.
        </p>

        <div style={{
          overflowX: "auto",
          WebkitOverflowScrolling: "touch",
          overscrollBehaviorX: "contain",
        }}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Collaborateur</th>
                <th style={styles.th}>Rôle</th>
                <th style={styles.th}>Date d'ajout</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>

            <tbody>
              {members.map((member) => (
                <tr key={member.user_id}>
                  <td style={styles.td}>
                    <strong>{member.email}</strong>
                  </td>

                  <td style={styles.td}>
                    {roleLabels[member.role] || member.role}
                  </td>

                  <td style={styles.td}>
                    {new Date(member.created_at).toLocaleDateString("fr-FR")}
                  </td>

                  <td style={styles.td}>
                    {member.role !== "owner" && (
                      <div style={styles.actions}>
                        <select
                          aria-label="Modifier le rôle"
                          value={member.role}
                          onChange={(e) =>
                            changeRole(member.user_id, e.target.value)
                          }
                          style={styles.smallSelect}
                        >
                          {myRole === "owner" && (
                            <option value="admin">Administrateur</option>
                          )}
                          <option value="cashier">Caissier</option>
                          <option value="stock_manager">
                            Gestionnaire de stock
                          </option>
                        </select>

                        <button
                          onClick={() => removeMember(member.user_id)}
                          style={styles.deleteButton}
                        >
                          Révoquer
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}

              {members.length === 0 && (
                <tr>
                  <td colSpan={4} style={styles.empty}>
                    Aucun collaborateur pour le moment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <div style={styles.note}>
        Les autorisations sont vérifiées côté serveur. Le propriétaire
        conserve son rôle et ne peut pas être supprimé depuis ce module.
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  container: {
    padding: "clamp(14px, 3vw, 30px)",
    maxWidth: "1250px",
    minWidth: 0,
    margin: "0 auto",
    color: "#17233f",
  },
  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: "15px",
    marginBottom: "25px",
    flexWrap: "wrap",
  },
  eyebrow: {
    color: "#2563ff",
    fontSize: "11px",
    fontWeight: 800,
    letterSpacing: "1px",
  },
  title: {
    fontSize: "clamp(24px, 4vw, 30px)",
    margin: "8px 0",
    fontWeight: 800,
  },
  subtitle: {
    color: "#64748b",
    margin: 0,
    fontSize: "14px",
  },
  counter: {
    background: "#eaf0ff",
    borderRadius: "12px",
    padding: "14px 22px",
    display: "flex",
    flexDirection: "column",
    color: "#2563ff",
    minWidth: "90px",
  },
  card: {
    background: "white",
    border: "1px solid #e5eaf2",
    borderRadius: "14px",
    padding: "clamp(14px, 2.5vw, 24px)",
    marginBottom: "18px",
    minWidth: 0,
    boxShadow: "0 3px 12px rgba(16,27,63,0.03)",
  },
  heading: {
    fontSize: "18px",
    margin: "0 0 7px",
    fontWeight: 750,
  },
  description: {
    fontSize: "13px",
    color: "#64748b",
    margin: "0 0 20px",
  },
  form: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 180px), 1fr))",
    gap: "14px",
    alignItems: "end",
  },
  field: {
    display: "flex",
    flexDirection: "column",
    gap: "7px",
  },
  label: {
    fontSize: "12px",
    fontWeight: 700,
  },
  input: {
    width: "100%",
    padding: "12px",
    border: "1px solid #dce3ef",
    borderRadius: "8px",
    background: "white",
    fontSize: "13px",
    minHeight: "46px",
    boxSizing: "border-box",
  },
  button: {
    border: 0,
    borderRadius: "8px",
    padding: "13px 18px",
    background: "#2563ff",
    color: "white",
    fontWeight: 700,
    cursor: "pointer",
    minHeight: "46px",
    touchAction: "manipulation",
  },
  table: {
    width: "100%",
    borderCollapse: "collapse",
    fontSize: "13px",
    minWidth: "650px",
  },
  th: {
    textAlign: "left",
    padding: "13px 10px",
    background: "#f5f7fb",
    color: "#52617c",
    fontSize: "11px",
  },
  td: {
    padding: "15px 10px",
    borderBottom: "1px solid #edf0f5",
    verticalAlign: "middle",
  },
  actions: {
    display: "flex",
    gap: "8px",
    alignItems: "center",
    flexWrap: "wrap",
  },
  smallSelect: {
    padding: "7px",
    border: "1px solid #dce3ef",
    borderRadius: "6px",
    background: "white",
    maxWidth: "160px",
    minHeight: "42px",
  },
  deleteButton: {
    padding: "7px 10px",
    border: "1px solid #fecaca",
    borderRadius: "6px",
    background: "#fff1f2",
    color: "#be123c",
    cursor: "pointer",
    minHeight: "42px",
    touchAction: "manipulation",
  },
  empty: {
    textAlign: "center",
    padding: "25px",
    color: "#64748b",
  },
  success: {
    background: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
    borderRadius: "9px",
    padding: "13px",
    marginBottom: "15px",
    fontSize: "13px",
  },
  alert: {
    background: "#fff1f2",
    color: "#be123c",
    border: "1px solid #fecdd3",
    borderRadius: "9px",
    padding: "13px",
    marginBottom: "15px",
    fontSize: "13px",
  },
  note: {
    padding: "15px",
    background: "#eef3ff",
    color: "#40547c",
    borderRadius: "9px",
    fontSize: "12px",
  },
};
