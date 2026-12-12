"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { supabase } from "@/lib/supabase";

export type BusinessCompany = {
  id: string;
  name: string;
  business_type: string | null;
  currency: string;
  role: string;
};

export type BusinessLocation = {
  id: string;
  company_id: string;
  name: string;
  code: string | null;
  location_type: string;
  is_primary: boolean;
};

type BusinessContextType = {
  companies: BusinessCompany[];
  locations: BusinessLocation[];
  activeCompany: BusinessCompany | null;
  activeLocation: BusinessLocation | null;
  loading: boolean;
  error: string;
  setActiveCompany: (id: string) => Promise<void>;
  setActiveLocation: (id: string) => void;
  refresh: () => Promise<void>;
};

const BusinessContext = createContext<BusinessContextType | undefined>(
  undefined
);

export function BusinessProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [companies, setCompanies] = useState<BusinessCompany[]>([]);
  const [locations, setLocations] = useState<BusinessLocation[]>([]);
  const [activeCompany, setActiveCompanyState] =
    useState<BusinessCompany | null>(null);
  const [activeLocation, setActiveLocationState] =
    useState<BusinessLocation | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const storageKey = (userId: string, type: string) =>
    `nextbusiness_${type}_${userId}`;

  const loadLocations = useCallback(
    async (company: BusinessCompany, userId: string) => {
      const { data, error: locationError } = await supabase
        .from("business_locations")
        .select("id,company_id,name,code,location_type,is_primary")
        .eq("company_id", company.id)
        .eq("is_active", true)
        .order("is_primary", { ascending: false })
        .order("name");

      if (locationError) {
        throw locationError;
      }

      let available = (data ?? []) as BusinessLocation[];

      // Limiter les établissements à ceux affectés à l'utilisateur.
      const { data: assignments, error: assignmentError } = await supabase
        .from("location_members")
        .select("location_id")
        .eq("company_id", company.id)
        .eq("user_id", userId);

      if (assignmentError) {
        throw assignmentError;
      }

      // Les propriétaires et administrateurs gèrent tous les établissements.
      // Pour les autres rôles, aucune affectation signifie aucun établissement.
      if (!['owner', 'admin'].includes(company.role)) {
        const allowedIds = new Set(
          (assignments ?? []).map((item) => item.location_id)
        );
        available = available.filter((location) => allowedIds.has(location.id));
      }

      const savedLocation = localStorage.getItem(
        storageKey(userId, "location")
      );

      const selected =
        available.find((location) => location.id === savedLocation) ??
        available.find((location) => location.is_primary) ??
        available[0] ??
        null;

      setLocations(available);
      setActiveLocationState(selected);

      if (selected) {
        localStorage.setItem(
          storageKey(userId, "location"),
          selected.id
        );
      }
    },
    []
  );

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;

      if (!user) {
        setCompanies([]);
        setLocations([]);
        setActiveCompanyState(null);
        setActiveLocationState(null);
        setLoading(false);
        return;
      }

      const { data: memberships, error: membershipError } =
        await supabase
          .from("company_members")
          .select("company_id,role")
          .eq("user_id", user.id);

      if (membershipError) throw membershipError;

      if (!memberships || memberships.length === 0) {
        setCompanies([]);
        setLocations([]);
        setActiveCompanyState(null);
        setActiveLocationState(null);
        setLoading(false);
        return;
      }

      const companyIds = memberships.map((item) => item.company_id);

      const { data: companyRows, error: companyError } =
        await supabase
          .from("companies")
          .select("id,name,business_type,currency")
          .in("id", companyIds)
          .order("name");

      if (companyError) throw companyError;

      const completeCompanies: BusinessCompany[] = (companyRows ?? []).map(
        (company) => ({
          ...company,
          role:
            memberships.find(
              (membership) => membership.company_id === company.id
            )?.role ?? "member",
        })
      );

      setCompanies(completeCompanies);

      const savedCompany = localStorage.getItem(
        storageKey(user.id, "company")
      );

      const selected =
        completeCompanies.find((company) => company.id === savedCompany) ??
        completeCompanies[0] ??
        null;

      setActiveCompanyState(selected);

      if (selected) {
        localStorage.setItem(
          storageKey(user.id, "company"),
          selected.id
        );

        await loadLocations(selected, user.id);
      } else {
        setLocations([]);
        setActiveLocationState(null);
      }
    } catch (err) {
      console.error("Business context:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger votre espace professionnel."
      );
    } finally {
      setLoading(false);
    }
  }, [loadLocations]);

  const setActiveCompany = useCallback(
    async (id: string) => {
      const company = companies.find((item) => item.id === id);

      if (!company) return;

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      setLoading(true);
      setError("");

      try {
        setActiveCompanyState(company);
        localStorage.setItem(storageKey(user.id, "company"), company.id);

        await loadLocations(company, user.id);
      } catch (err) {
        setError(
          err instanceof Error
            ? err.message
            : "Impossible de charger les établissements."
        );
      } finally {
        setLoading(false);
      }
    },
    [companies, loadLocations]
  );

  const setActiveLocation = useCallback(
    (id: string) => {
      const location = locations.find((item) => item.id === id);

      if (!location) return;

      setActiveLocationState(location);

      void supabase.auth.getUser().then(({ data }) => {
        if (data.user) {
          localStorage.setItem(
            storageKey(data.user.id, "location"),
            location.id
          );
        }
      });
    },
    [locations]
  );

  useEffect(() => {
    void refresh();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_IN" || event === "SIGNED_OUT") {
        void refresh();
      }
    });

    return () => subscription.unsubscribe();
  }, [refresh]);

  return (
    <BusinessContext.Provider
      value={{
        companies,
        locations,
        activeCompany,
        activeLocation,
        loading,
        error,
        setActiveCompany,
        setActiveLocation,
        refresh,
      }}
    >
      {children}
    </BusinessContext.Provider>
  );
}

export function useBusiness() {
  const context = useContext(BusinessContext);

  if (!context) {
    throw new Error(
      "useBusiness doit être utilisé dans BusinessProvider."
    );
  }

  return context;
}
