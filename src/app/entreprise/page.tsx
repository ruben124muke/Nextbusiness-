"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { useBusiness } from "@/contexts/BusinessContext";

type LocationType = "store" | "warehouse" | "office" | "agency" | "factory" | "other";

const locationLabels: Record<LocationType, string> = {
  store: "Boutique / Magasin",
  warehouse: "Entrepôt",
  office: "Bureau",
  agency: "Agence",
  factory: "Usine",
  other: "Autre",
};

export default function Entreprise() {
  const router = useRouter();
  const {
    companies,
    locations,
    activeCompany,
    loading,
    error: contextError,
    refresh,
    setActiveCompany,
  } = useBusiness();

  const [companyName, setCompanyName] = useState("");
  const [businessType, setBusinessType] = useState("Commerce de détail");
  const [currency, setCurrency] = useState("CDF");
  const [locationName, setLocationName] = useState("");
  const [locationCode, setLocationCode] = useState("");
  const [locationType, setLocationType] = useState<LocationType>("store");
  const [locationAddress, setLocationAddress] = useState("");
  const [locationPhone, setLocationPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState("");

  const canManage = activeCompany && ["owner", "admin"].includes(activeCompany.role);

  async function createCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!companyName.trim()) return setMessage("Veuillez saisir le nom de l'entreprise.");
    setBusy(true); setMessage(""); setSuccess("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) { router.push("/connexion"); return; }

      const { data: companyId, error: createError } = await supabase.rpc("create_company", {
        p_name: companyName.trim(),
        p_business_type: businessType,
        p_currency: currency,
      });
      if (createError) throw createError;
      if (!companyId || typeof companyId !== "string") throw new Error("La création n'a pas retourné d'identifiant d'entreprise.");

      // Créer immédiatement l'établissement principal de la nouvelle entreprise.
      const { error: locationError } = await supabase.from("business_locations").insert({
        company_id: companyId,
        name: "Établissement principal",
        code: "MAIN",
        location_type: "store",
        is_primary: true,
        is_active: true,
        created_by: user.id,
      });
      if (locationError) throw new Error(`Entreprise créée, mais établissement principal non créé : ${locationError.message}`);

      // Pré-sélectionner la nouvelle entreprise avant de recharger le contexte.
      localStorage.setItem(`nextbusiness_company_${user.id}`, companyId);
      await refresh();
      setSuccess("Entreprise créée. Votre nouvel espace est en cours de chargement.");
      window.location.reload();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Impossible de créer l'entreprise.");
    } finally { setBusy(false); }
  }

  async function createLocation(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeCompany) return setMessage("Sélectionnez d'abord une entreprise.");
    if (!canManage) return setMessage("Seuls le propriétaire et les administrateurs peuvent ajouter un établissement.");
    if (!locationName.trim() || !locationCode.trim()) return setMessage("Le nom et le code de l'établissement sont obligatoires.");
    setBusy(true); setMessage(""); setSuccess("");
    try {
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      if (!user) { router.push("/connexion"); return; }

      const isFirst = locations.length === 0;
      const { error: insertError } = await supabase.from("business_locations").insert({
        company_id: activeCompany.id,
        name: locationName.trim(),
        code: locationCode.trim().toUpperCase(),
        location_type: locationType,
        address: locationAddress.trim() || null,
        phone: locationPhone.trim() || null,
        is_primary: isFirst,
        is_active: true,
        created_by: user.id,
      });
      if (insertError) throw insertError;

      setLocationName(""); setLocationCode(""); setLocationAddress(""); setLocationPhone("");
      await refresh();
      setSuccess("Établissement ajouté avec succès.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Impossible d'ajouter l'établissement.");
    } finally { setBusy(false); }
  }

  async function makePrimary(locationId: string) {
    if (!activeCompany || !canManage) return;
    setBusy(true); setMessage(""); setSuccess("");
    try {
      // Retirer d'abord le statut principal, puis l'attribuer à l'établissement choisi.
      const { error: clearError } = await supabase.from("business_locations")
        .update({ is_primary: false }).eq("company_id", activeCompany.id).eq("is_primary", true);
      if (clearError) throw clearError;
      const { error: setError } = await supabase.from("business_locations")
        .update({ is_primary: true }).eq("company_id", activeCompany.id).eq("id", locationId);
      if (setError) throw setError;
      await refresh();
      setSuccess("Établissement principal mis à jour.");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Impossible de modifier l'établissement principal.");
      await refresh();
    } finally { setBusy(false); }
  }

  async function logout() {
    await supabase.auth.signOut();
    router.push("/");
  }

  return (
    <main className="dashboard">
      <nav className="nav">
        <button className="text-button" onClick={() => router.push("/dashboard")}>Retour au tableau de bord</button>
        <button className="text-button" onClick={logout}>Déconnexion</button>
      </nav>
      <section className="panel" style={{ maxWidth: 920, margin: "24px auto", padding: 24 }}>
        <div className="eyebrow">ADMINISTRATION DE VOTRE ESPACE</div>
        <h1>Entreprises et établissements</h1>
        <p className="muted">Gérez plusieurs entreprises et leurs différents points d'exploitation depuis un seul compte.</p>

        {contextError && <p className="notice">{contextError}</p>}
        {message && <p className="notice">{message}</p>}
        {success && <p className="notice" style={{ borderColor: "#16a34a" }}>{success}</p>}
        {loading ? <p className="muted">Chargement de vos espaces...</p> : (
          <>
            <section style={{ marginTop: 24 }}>
              <h2>Mes entreprises ({companies.length})</h2>
              {companies.length ? (
                <div style={{ display: "grid", gap: 10 }}>
                  {companies.map((company) => (
                    <div key={company.id} style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: 14, border: "1px solid #e5e7eb", borderRadius: 10 }}>
                      <div><b>{company.name}</b><div className="muted">{company.business_type || "Activité non précisée"} · {company.currency} · {company.role}</div></div>
                      {activeCompany?.id === company.id ? <span className="muted">Entreprise active</span> : <button className="button" disabled={busy} onClick={() => void setActiveCompany(company.id)}>Activer</button>}
                    </div>
                  ))}
                </div>
              ) : <p className="muted">Aucune entreprise associée à votre compte.</p>}
            </section>

            <section style={{ marginTop: 30, paddingTop: 22, borderTop: "1px solid #e5e7eb" }}>
              <h2>Créer une autre entreprise</h2>
              <p className="muted">Chaque entreprise disposera de ses propres produits, ventes, clients et finances.</p>
              <form onSubmit={createCompany} style={{ display: "grid", gap: 10, maxWidth: 560 }}>
                <label>Nom de l'entreprise</label>
                <input required value={companyName} onChange={(e) => setCompanyName(e.target.value)} placeholder="Ex. Établissement KVM" />
                <label>Activité principale</label>
                <select value={businessType} onChange={(e) => setBusinessType(e.target.value)}>
                  <option>Commerce de détail</option><option>Commerce de gros</option><option>Supermarché</option><option>Restaurant</option><option>Services</option><option>Construction</option><option>Agriculture</option><option>Transport</option><option>Fabrication</option><option>Autre</option>
                </select>
                <label>Devise principale</label>
                <select value={currency} onChange={(e) => setCurrency(e.target.value)}><option value="CDF">Franc congolais (CDF)</option><option value="USD">Dollar américain (USD)</option></select>
                <button className="button primary" disabled={busy}>{busy ? "Création..." : "Créer l'entreprise"}</button>
              </form>
            </section>

            {activeCompany && <section style={{ marginTop: 30, paddingTop: 22, borderTop: "1px solid #e5e7eb" }}>
              <h2>Établissements de {activeCompany.name} ({locations.length})</h2>
              {locations.length ? <div style={{ display: "grid", gap: 10, marginTop: 12 }}>
                {locations.map((location) => <div key={location.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap", padding: 14, border: "1px solid #e5e7eb", borderRadius: 10 }}>
                  <div><b>{location.name}</b> {location.is_primary && <span className="muted">· Principal</span>}<div className="muted">{location.code || "Sans code"} · {locationLabels[location.location_type as LocationType] || location.location_type}</div></div>
                  {!location.is_primary && canManage && <button className="button" disabled={busy} onClick={() => void makePrimary(location.id)}>Définir principal</button>}
                </div>)}
              </div> : <p className="muted">Aucun établissement accessible pour cette entreprise.</p>}

              {canManage ? <form onSubmit={createLocation} style={{ display: "grid", gap: 10, maxWidth: 560, marginTop: 22 }}>
                <h3>Ajouter un établissement</h3>
                <label>Nom</label><input required value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder="Ex. Boutique du centre" />
                <label>Code unique dans l'entreprise</label><input required value={locationCode} onChange={(e) => setLocationCode(e.target.value)} placeholder="Ex. BOUTIQUE-02" />
                <label>Type</label><select value={locationType} onChange={(e) => setLocationType(e.target.value as LocationType)}>{Object.entries(locationLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
                <label>Adresse (facultatif)</label><input value={locationAddress} onChange={(e) => setLocationAddress(e.target.value)} placeholder="Adresse de l'établissement" />
                <label>Téléphone (facultatif)</label><input value={locationPhone} onChange={(e) => setLocationPhone(e.target.value)} placeholder="Numéro de contact" />
                <button className="button primary" disabled={busy}>{busy ? "Enregistrement..." : "Ajouter l'établissement"}</button>
              </form> : <p className="muted">Seuls le propriétaire et les administrateurs peuvent gérer les établissements.</p>}
            </section>}
          </>
        )}
      </section>
    </main>
  );
}
