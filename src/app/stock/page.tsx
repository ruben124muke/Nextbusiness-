"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";

type Product = {
  id: string;
  name: string;
  sku: string | null;
  purchase_price: number;
  selling_price: number;
  currency: string;
  stock_quantity: number;
  min_stock: number;
  unit: string;
};

type Movement = {
  id: string;
  product_id: string;
  movement_type: "IN" | "OUT";
  quantity: number;
  note: string | null;
  created_at: string;
};

type Operation = "IN" | "OUT" | "ADJUST";

export default function StockPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [companyId, setCompanyId] = useState("");
  const [userId, setUserId] = useState("");
  const [canManage, setCanManage] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [operation, setOperation] = useState<Operation>("IN");
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        throw new Error("Vous devez être connecté.");
      }

      setUserId(authData.user.id);

      const { data: membership, error: membershipError } =
        await supabase
          .from("company_members")
          .select("company_id, role")
          .eq("user_id", authData.user.id)
          .limit(1)
          .maybeSingle();

      if (membershipError) throw membershipError;

      if (!membership) {
        throw new Error("Aucune entreprise associée à ce compte.");
      }

      setCompanyId(membership.company_id);

      setCanManage(
        ["owner", "admin", "stock_manager"].includes(membership.role)
      );

      const { data: productData, error: productError } =
        await supabase
          .from("products")
          .select(
            "id,name,sku,purchase_price,selling_price,currency,stock_quantity,min_stock,unit"
          )
          .eq("company_id", membership.company_id)
          .order("name");

      if (productError) throw productError;

      const { data: movementData, error: movementError } =
        await supabase
          .from("stock_movements")
          .select("id,product_id,movement_type,quantity,note,created_at")
          .eq("company_id", membership.company_id)
          .order("created_at", { ascending: false })
          .limit(100);

      if (movementError) throw movementError;

      const loadedProducts = (productData || []) as Product[];

      setProducts(loadedProducts);
      setMovements((movementData || []) as Movement[]);

      setProductId((current) =>
        loadedProducts.some((p) => p.id === current)
          ? current
          : loadedProducts[0]?.id || ""
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible de charger les données du stock."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const selectedProduct = products.find((p) => p.id === productId);

  const stats = useMemo(() => {
    const totalValue = { CDF: 0, USD: 0 };

    products.forEach((product) => {
      const currency = product.currency?.toUpperCase();

      if (currency === "CDF" || currency === "USD") {
        totalValue[currency] +=
          Number(product.purchase_price || 0) *
          Number(product.stock_quantity || 0);
      }
    });

    return {
      totalProducts: products.length,
      outOfStock: products.filter(
        (p) => Number(p.stock_quantity) <= 0
      ).length,
      lowStock: products.filter(
        (p) =>
          Number(p.stock_quantity) > 0 &&
          Number(p.stock_quantity) <= Number(p.min_stock)
      ).length,
      totalValue,
    };
  }, [products]);

  async function saveMovement(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!canManage) {
      setError("Vous n'avez pas les droits nécessaires.");
      return;
    }

    if (!productId || !selectedProduct) {
      setError("Sélectionnez un produit.");
      return;
    }

    if (!companyId || !userId) {
      setError("Session ou entreprise introuvable.");
      return;
    }

    const enteredQuantity = Number(quantity);

    if (!Number.isFinite(enteredQuantity) || enteredQuantity < 0) {
      setError("Saisissez une quantité valide.");
      return;
    }

    if (operation !== "ADJUST" && enteredQuantity <= 0) {
      setError("La quantité doit être supérieure à zéro.");
      return;
    }

    let movementType: "IN" | "OUT" = "IN";
    let movementQuantity = enteredQuantity;
    let movementNote = note.trim();

    if (operation === "OUT") {
      movementType = "OUT";

      if (enteredQuantity > Number(selectedProduct.stock_quantity)) {
        setError("Stock insuffisant pour cette sortie.");
        return;
      }
    }

    if (operation === "ADJUST") {
      const difference =
        enteredQuantity - Number(selectedProduct.stock_quantity);

      if (difference === 0) {
        setError("La quantité physique est déjà identique au stock.");
        return;
      }

      movementType = difference > 0 ? "IN" : "OUT";
      movementQuantity = Math.abs(difference);
      movementNote = movementNote || "Ajustement du stock";
    }

    setSaving(true);

    try {
      const { error: insertError } = await supabase
        .from("stock_movements")
        .insert({
          company_id: companyId,
          product_id: productId,
          movement_type: movementType,
          quantity: movementQuantity,
          note: movementNote || null,
          created_by: userId,
        });

      if (insertError) throw insertError;

      setSuccess(
        operation === "ADJUST"
          ? "Ajustement du stock enregistré avec succès."
          : operation === "IN"
            ? "Entrée de marchandises enregistrée avec succès."
            : "Sortie de marchandises enregistrée avec succès."
      );

      setQuantity("");
      setNote("");

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Impossible d'enregistrer ce mouvement."
      );
    } finally {
      setSaving(false);
    }
  }

  const money = (value: number, currency: string) =>
    new Intl.NumberFormat("fr-FR", {
      maximumFractionDigits: 2,
    }).format(value) + " " + currency;

  const productName = (id: string) =>
    products.find((p) => p.id === id)?.name || "Produit inconnu";

  const cardStyle: React.CSSProperties = {
    background: "#fff",
    border: "1px solid #e7ebf3",
    borderRadius: 12,
    padding: 18,
    minWidth: 0,
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: 12,
    border: "1px solid #dce2ed",
    borderRadius: 8,
    background: "#fff",
    color: "#17213c",
    fontSize: 14,
  };

  if (loading) {
    return (
      <div style={{ padding: 30, color: "#64748b" }}>
        Chargement de la gestion du stock...
      </div>
    );
  }

  return (
    <div
      style={{
        padding: "28px",
        maxWidth: 1400,
        margin: "0 auto",
        color: "#17213c",
      }}
    >
      <div style={{ marginBottom: 25 }}>
        <h1 style={{ fontSize: 27, fontWeight: 800, margin: 0 }}>
          Gestion du stock
        </h1>
        <p style={{ color: "#64748b", marginTop: 7 }}>
          Suivez les marchandises, les mouvements et la valeur de votre stock.
        </p>
      </div>

      {error && (
        <div
          style={{
            background: "#fff1f2",
            color: "#be123c",
            padding: 13,
            borderRadius: 8,
            marginBottom: 16,
          }}
        >
          {error}
        </div>
      )}

      {success && (
        <div
          style={{
            background: "#ecfdf5",
            color: "#047857",
            padding: 13,
            borderRadius: 8,
            marginBottom: 16,
          }}
        >
          {success}
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
          gap: 14,
          marginBottom: 25,
        }}
      >
        <div style={cardStyle}>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Produits enregistrés
          </div>
          <strong style={{ fontSize: 28 }}>{stats.totalProducts}</strong>
        </div>

        <div style={cardStyle}>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Produits en rupture
          </div>
          <strong style={{ fontSize: 28, color: "#dc2626" }}>
            {stats.outOfStock}
          </strong>
        </div>

        <div style={cardStyle}>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Stock faible
          </div>
          <strong style={{ fontSize: 28, color: "#d97706" }}>
            {stats.lowStock}
          </strong>
        </div>

        <div style={cardStyle}>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Valeur du stock en CDF
          </div>
          <strong style={{ fontSize: 20 }}>
            {money(stats.totalValue.CDF, "CDF")}
          </strong>
        </div>

        <div style={cardStyle}>
          <div style={{ color: "#64748b", fontSize: 13 }}>
            Valeur du stock en USD
          </div>
          <strong style={{ fontSize: 20 }}>
            {money(stats.totalValue.USD, "USD")}
          </strong>
        </div>
      </div>

      <section style={{ ...cardStyle, marginBottom: 25 }}>
        <h2 style={{ fontSize: 19, marginTop: 0 }}>
          Enregistrer un mouvement
        </h2>

        {!canManage && (
          <p style={{ color: "#b45309" }}>
            Votre rôle ne permet pas de modifier le stock.
          </p>
        )}

        {canManage && (
          <form onSubmit={saveMovement}>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit,minmax(190px,1fr))",
                gap: 15,
              }}
            >
              <label>
                <span style={{ display: "block", marginBottom: 7 }}>
                  Type d'opération
                </span>
                <select
                  style={inputStyle}
                  value={operation}
                  onChange={(e) =>
                    setOperation(e.target.value as Operation)
                  }
                >
                  <option value="IN">Entrée de marchandises</option>
                  <option value="OUT">Sortie de marchandises</option>
                  <option value="ADJUST">Ajustement du stock</option>
                </select>
              </label>

              <label>
                <span style={{ display: "block", marginBottom: 7 }}>
                  Produit
                </span>
                <select
                  style={inputStyle}
                  value={productId}
                  onChange={(e) => setProductId(e.target.value)}
                  required
                >
                  <option value="">Choisir un produit</option>
                  {products.map((product) => (
                    <option key={product.id} value={product.id}>
                      {product.name} — {product.stock_quantity} {product.unit}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span style={{ display: "block", marginBottom: 7 }}>
                  {operation === "ADJUST"
                    ? "Quantité physique constatée"
                    : "Quantité"}
                </span>
                <input
                  style={inputStyle}
                  type="number"
                  min="0"
                  step="0.01"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder="Ex. 20"
                  required
                />
              </label>

              <label>
                <span style={{ display: "block", marginBottom: 7 }}>
                  Observation
                </span>
                <input
                  style={inputStyle}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Motif ou commentaire"
                />
              </label>
            </div>

            {selectedProduct && (
              <p style={{ color: "#64748b", fontSize: 13 }}>
                Stock actuel :{" "}
                <strong>
                  {selectedProduct.stock_quantity} {selectedProduct.unit}
                </strong>
                {operation === "ADJUST" &&
                  " — Saisissez la quantité réellement présente."}
              </p>
            )}

            <button
              type="submit"
              disabled={saving || products.length === 0}
              style={{
                marginTop: 12,
                padding: "12px 20px",
                border: 0,
                borderRadius: 8,
                background: "#2563ff",
                color: "#fff",
                fontWeight: 700,
                cursor: "pointer",
                opacity: saving ? 0.6 : 1,
              }}
            >
              {saving ? "Enregistrement..." : "Enregistrer le mouvement"}
            </button>
          </form>
        )}
      </section>

      <section style={{ ...cardStyle, marginBottom: 25 }}>
        <h2 style={{ fontSize: 19, marginTop: 0 }}>
          État actuel du stock
        </h2>

        {products.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            Aucun produit enregistré. Ajoutez d'abord des produits.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 650,
                fontSize: 13,
              }}
            >
              <thead>
                <tr style={{ background: "#f5f7fb", textAlign: "left" }}>
                  <th style={{ padding: 12 }}>Produit</th>
                  <th style={{ padding: 12 }}>Référence</th>
                  <th style={{ padding: 12 }}>Quantité</th>
                  <th style={{ padding: 12 }}>Seuil minimum</th>
                  <th style={{ padding: 12 }}>Valeur d'achat</th>
                  <th style={{ padding: 12 }}>État</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => {
                  const stock = Number(product.stock_quantity);
                  const minimum = Number(product.min_stock);
                  const status =
                    stock <= 0
                      ? "Rupture"
                      : stock <= minimum
                        ? "Stock faible"
                        : "Disponible";

                  return (
                    <tr
                      key={product.id}
                      style={{ borderBottom: "1px solid #edf0f5" }}
                    >
                      <td style={{ padding: 12, fontWeight: 650 }}>
                        {product.name}
                      </td>
                      <td style={{ padding: 12 }}>{product.sku || "—"}</td>
                      <td style={{ padding: 12 }}>
                        {stock} {product.unit}
                      </td>
                      <td style={{ padding: 12 }}>
                        {minimum} {product.unit}
                      </td>
                      <td style={{ padding: 12 }}>
                        {money(
                          Number(product.purchase_price) * stock,
                          product.currency
                        )}
                      </td>
                      <td style={{ padding: 12 }}>
                        <span
                          style={{
                            color:
                              status === "Rupture"
                                ? "#dc2626"
                                : status === "Stock faible"
                                  ? "#d97706"
                                  : "#047857",
                            fontWeight: 700,
                          }}
                        >
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section style={cardStyle}>
        <h2 style={{ fontSize: 19, marginTop: 0 }}>
          Historique des mouvements
        </h2>

        {movements.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            Aucun mouvement de stock enregistré.
          </p>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table
              style={{
                width: "100%",
                borderCollapse: "collapse",
                minWidth: 550,
                fontSize: 13,
              }}
            >
              <thead>
                <tr style={{ background: "#f5f7fb", textAlign: "left" }}>
                  <th style={{ padding: 12 }}>Date</th>
                  <th style={{ padding: 12 }}>Produit</th>
                  <th style={{ padding: 12 }}>Mouvement</th>
                  <th style={{ padding: 12 }}>Quantité</th>
                  <th style={{ padding: 12 }}>Observation</th>
                </tr>
              </thead>
              <tbody>
                {movements.map((movement) => (
                  <tr
                    key={movement.id}
                    style={{ borderBottom: "1px solid #edf0f5" }}
                  >
                    <td style={{ padding: 12 }}>
                      {new Date(movement.created_at).toLocaleString("fr-FR")}
                    </td>
                    <td style={{ padding: 12 }}>
                      {productName(movement.product_id)}
                    </td>
                    <td
                      style={{
                        padding: 12,
                        fontWeight: 700,
                        color:
                          movement.movement_type === "IN"
                            ? "#047857"
                            : "#dc2626",
                      }}
                    >
                      {movement.movement_type === "IN" ? "Entrée" : "Sortie"}
                    </td>
                    <td style={{ padding: 12 }}>{movement.quantity}</td>
                    <td style={{ padding: 12 }}>{movement.note || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
