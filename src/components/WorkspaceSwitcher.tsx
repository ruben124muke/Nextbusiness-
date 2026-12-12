"use client";

import { useBusiness } from "@/contexts/BusinessContext";
import { useRouter } from "next/navigation";

export default function WorkspaceSwitcher() {
  const router = useRouter();

  const {
    companies,
    locations,
    activeCompany,
    activeLocation,
    loading,
    error,
    setActiveCompany,
    setActiveLocation,
  } = useBusiness();

  return (
    <div className="workspace-switcher">
      <div className="workspace-label">ESPACE DE TRAVAIL</div>

      {loading ? (
        <div className="workspace-loading">
          Chargement des espaces...
        </div>
      ) : companies.length === 0 ? (
        <button
          type="button"
          className="workspace-empty"
          onClick={() => router.push("/entreprise")}
        >
          Créer ou rejoindre une entreprise
        </button>
      ) : (
        <>
          <label className="workspace-field-label">
            Entreprise
          </label>

          <select
            className="workspace-select"
            value={activeCompany?.id ?? ""}
            onChange={(event) =>
              void setActiveCompany(event.target.value)
            }
          >
            {companies.map((company) => (
              <option key={company.id} value={company.id}>
                {company.name}
              </option>
            ))}
          </select>

          <label className="workspace-field-label">
            Établissement
          </label>

          <select
            className="workspace-select"
            value={activeLocation?.id ?? ""}
            onChange={(event) =>
              setActiveLocation(event.target.value)
            }
            disabled={!locations.length}
          >
            {locations.length === 0 ? (
              <option value="">Aucun établissement disponible</option>
            ) : (
              locations.map((location) => (
                <option key={location.id} value={location.id}>
                  {location.name}
                  {location.is_primary ? " (Principal)" : ""}
                </option>
              ))
            )}
          </select>

          <div className="workspace-role">
            {activeCompany?.role ?? ""}
          </div>
        </>
      )}

      {error && (
        <div className="workspace-error">
          {error}
        </div>
      )}

      <style jsx>{`
        .workspace-switcher {
          margin: 16px 13px 5px;
          padding: 14px 11px;
          border-radius: 10px;
          background: rgba(255,255,255,0.07);
          border: 1px solid rgba(255,255,255,0.1);
        }

        .workspace-label {
          color: #91a0c4;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 1px;
          margin-bottom: 13px;
        }

        .workspace-field-label {
          display: block;
          color: #b9c6e0;
          font-size: 10px;
          margin: 10px 0 5px;
        }

        .workspace-select {
          width: 100%;
          min-height: 39px;
          padding: 7px;
          border-radius: 6px;
          border: 1px solid rgba(255,255,255,0.15);
          background: #17264f;
          color: white;
          font-size: 12px;
          outline: none;
        }

        .workspace-select:focus {
          border-color: #70a0ff;
        }

        .workspace-select option {
          background: #17264f;
          color: white;
        }

        .workspace-loading,
        .workspace-empty {
          color: #d7def0;
          font-size: 12px;
        }

        .workspace-empty {
          width: 100%;
          border: 0;
          background: transparent;
          text-align: left;
          cursor: pointer;
          padding: 8px 0;
        }

        .workspace-role {
          color: #91a0c4;
          font-size: 10px;
          margin-top: 10px;
          text-transform: capitalize;
        }

        .workspace-error {
          color: #ffb4b4;
          font-size: 11px;
          margin-top: 10px;
          overflow-wrap: anywhere;
        }
      `}</style>
    </div>
  );
}
