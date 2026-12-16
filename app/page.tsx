"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DashboardState } from "@/lib/types";
import { formatMoney } from "@/lib/calc";

const TABS = ["Tableau de bord", "Caisse", "Produits & stock", "Finance", "Sécurité", "Offres"] as const;
type Tab = (typeof TABS)[number];

const PLANS = [
  { name: "Free", price: "0 $", per: "pour découvrir", features: ["1 boutique, 100 produits", "Caisse et stock de base", "Alertes de stock bas", "Sécurité de base incluse", "Bilan journalier simplifié"] },
  { name: "Pro", price: "15 $", per: "par mois", featured: true, features: ["Ventes et achats complets", "Employés et rôles", "Sécurité et audit avancés", "Rapports détaillés", "Assistant IA (quota inclus)"] },
  { name: "Business", price: "39 $", per: "par mois", features: ["Plusieurs boutiques", "Gestion centralisée et transferts", "IA prédictive avancée", "Salaires et performances", "Mode hors connexion avancé"] },
  { name: "Enterprise", price: "99 $+", per: "par mois, sur devis", features: ["Multi-entités, limites sur mesure", "API et intégrations", "Audit avancé", "Rapports personnalisés", "Assistance prioritaire"] },
];

export default function Home() {
  const [tab, setTab] = useState<Tab>("Tableau de bord");
  const [state, setState] = useState<DashboardState | null>(null);
  const [shopId, setShopId] = useState<string>("");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [token, setToken] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/dashboard", { cache: "no-store" });
    if (!res.ok) throw new Error("Impossible de charger les données.");
    const data = (await res.json()) as DashboardState;
    setState(data);
    setShopId((prev) => prev || data.shops[0]?.id || "");
  }, []);

  useEffect(() => {
    load().catch((e) => setError(e instanceof Error ? e.message : "Erreur de chargement."));
    setToken(sessionStorage.getItem("sm-admin-token") ?? "");
  }, [load]);

  async function post(path: string, body: unknown, okMessage: string) {
    setError(""); setSuccess("");
    const res = await fetch(path, {
      method: "POST",
      headers: { "content-type": "application/json", ...(token ? { "x-admin-token": token } : {}) },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { setError(data.error ?? "Opération refusée."); return false; }
    setSuccess(okMessage);
    await load();
    return true;
  }

  const products = useMemo(() => state?.products.filter((p) => p.shopId === shopId) ?? [], [state, shopId]);
  const sales = useMemo(() => state?.sales.filter((s) => s.shopId === shopId) ?? [], [state, shopId]);
  const expenses = useMemo(() => state?.expenses.filter((e) => e.shopId === shopId) ?? [], [state, shopId]);
  const cartTotal = Object.entries(cart).reduce((sum, [id, qty]) => {
    const p = products.find((x) => x.id === id);
    return sum + (p ? p.priceCents * qty : 0);
  }, 0);

  if (!state) {
    return <main className="wrap"><p className="muted">Chargement de ShopManager…</p>{error && <div className="notice error">{error}</div>}</main>;
  }
  const k = state.kpis;

  return (
    <main className="wrap">
      <header className="top">
        <div className="brand">
          <div className="logo">S</div>
          <div>
            <h1>ShopManager</h1>
            <p>Savoir ce qui se passe dans votre boutique, sans être présent partout.</p>
          </div>
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
          <span className={`badge ${state.mode === "demo" ? "demo" : "live"}`}>
            {state.mode === "demo" ? "Mode démonstration" : "Base de données connectée"}
          </span>
          <select aria-label="Boutique" value={shopId} onChange={(e) => { setShopId(e.target.value); setCart({}); }}>
            {state.shops.map((s) => <option key={s.id} value={s.id}>{s.name}{s.city ? ` — ${s.city}` : ""}</option>)}
          </select>
          <input
            aria-label="Jeton administrateur" type="password" placeholder="Jeton admin (si requis)"
            value={token} style={{ minWidth: 170 }}
            onChange={(e) => { setToken(e.target.value); sessionStorage.setItem("sm-admin-token", e.target.value); }}
          />
        </div>
      </header>

      {state.mode === "demo" && (
        <div className="notice demo">
          <strong>Démonstration :</strong> aucune base PostgreSQL n&apos;est configurée (variable
          <code> DATABASE_URL</code> absente). Les données affichées sont des exemples en mémoire,
          perdues au redémarrage. Branchez Neon ou Supabase pour un usage réel — voir le README du dépôt.
        </div>
      )}
      {error && <div className="notice error">{error}</div>}
      {success && <div className="notice success">{success}</div>}

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>

      {tab === "Tableau de bord" && (
        <>
          <div className="grid kpis">
            <div className="card kpi hero"><div className="label">Bénéfice estimé (toutes boutiques)</div><div className="value">{formatMoney(k.profitCents)}</div><div className="muted">CA − coût des produits − dépenses</div></div>
            <div className="card kpi"><div className="label">Chiffre d&apos;affaires</div><div className="value">{formatMoney(k.revenueCents)}</div><div className="muted">{k.salesCount} vente(s)</div></div>
            <div className="card kpi"><div className="label">Coût des produits vendus</div><div className="value">{formatMoney(k.cogsCents)}</div></div>
            <div className="card kpi"><div className="label">Dépenses</div><div className="value">{formatMoney(k.expensesCents)}</div></div>
            <div className="card kpi"><div className="label">Créances clients</div><div className="value">{formatMoney(k.receivablesCents)}</div><div className="muted">ventes non soldées</div></div>
            <div className="card kpi"><div className="label">Alertes stock</div><div className="value">{k.lowStockCount}</div><div className="muted">produit(s) au seuil ou en dessous</div></div>
          </div>
          <div className="grid two" style={{ marginTop: 16 }}>
            <section className="card">
              <h2>Ventes récentes — boutique sélectionnée</h2>
              {sales.length === 0 ? <p className="muted">Aucune vente pour le moment. Ouvrez la Caisse pour encaisser.</p> : (
                <table><thead><tr><th>Date</th><th>Articles</th><th>Paiement</th><th>Total</th><th>Payé</th></tr></thead>
                  <tbody>{sales.slice(0, 8).map((s) => (
                    <tr key={s.id}><td>{new Date(s.createdAt).toLocaleString("fr-FR")}</td><td>{s.itemCount}</td>
                      <td>{s.method === "MOBILE_MONEY" ? "Mobile money (manuel)" : s.method}</td>
                      <td>{formatMoney(s.totalCents)}</td><td>{formatMoney(s.paidCents)}</td></tr>
                  ))}</tbody></table>
              )}
            </section>
            <section className="card">
              <h2>Alertes</h2>
              {state.alerts.length === 0 ? <p className="muted">Aucune alerte ouverte. Tout est sous contrôle.</p> :
                state.alerts.slice(0, 6).map((a) => (
                  <p key={a.id}><span className={`pill ${a.level === "CRITICAL" ? "bad" : "warn"}`}>{a.level}</span>{" "}
                    <strong>{a.title}</strong><br /><span className="muted">{a.detail}</span></p>
                ))}
            </section>
          </div>
        </>
      )}

      {tab === "Caisse" && (
        <div className="grid two">
          <section className="card">
            <h2>Produits — cliquez pour ajouter au panier</h2>
            {products.length === 0 ? <p className="muted">Aucun produit dans cette boutique. Ajoutez-en dans « Produits &amp; stock ».</p> : (
              <table><thead><tr><th>Produit</th><th>Prix</th><th>Stock</th><th></th></tr></thead>
                <tbody>{products.map((p) => (
                  <tr key={p.id}><td>{p.name}</td><td>{formatMoney(p.priceCents)}</td>
                    <td><span className={`pill ${p.stock === 0 ? "bad" : p.stock <= p.lowStockAt ? "warn" : "ok"}`}>{p.stock}</span></td>
                    <td><button className="ghost" disabled={p.stock === 0}
                      onClick={() => setCart((c) => ({ ...c, [p.id]: Math.min(p.stock, (c[p.id] ?? 0) + 1) }))}>+ Ajouter</button></td></tr>
                ))}</tbody></table>
            )}
          </section>
          <section className="card">
            <h2>Panier</h2>
            {Object.keys(cart).length === 0 ? <p className="muted">Le panier est vide.</p> : (
              <table><tbody>{Object.entries(cart).map(([id, qty]) => {
                const p = products.find((x) => x.id === id);
                if (!p) return null;
                return <tr key={id}><td>{p.name}</td><td>× {qty}</td><td>{formatMoney(p.priceCents * qty)}</td>
                  <td><button className="ghost" onClick={() => setCart((c) => { const n = { ...c }; delete n[id]; return n; })}>Retirer</button></td></tr>;
              })}</tbody></table>
            )}
            <p style={{ fontSize: 20 }}><strong>Total : {formatMoney(cartTotal)}</strong></p>
            <form className="row" onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const ok = await post("/api/sales", {
                shopId,
                items: Object.entries(cart).map(([productId, quantity]) => ({ productId, quantity })),
                discount: f.get("discount"), paid: f.get("paid") || (cartTotal / 100).toFixed(2), method: f.get("method"),
              }, "Vente encaissée, stock mis à jour et opération tracée dans l'audit.");
              if (ok) setCart({});
            }}>
              <div className="field"><label>Remise ($)</label><input name="discount" type="number" step="0.01" min="0" defaultValue="0" /></div>
              <div className="field"><label>Montant payé ($)</label><input name="paid" type="number" step="0.01" min="0" placeholder="Total si vide" /></div>
              <div className="field"><label>Paiement</label>
                <select name="method">
                  <option value="CASH">Espèces</option>
                  <option value="MOBILE_MONEY">Mobile money (enregistré manuellement)</option>
                  <option value="CARD">Carte</option>
                  <option value="CREDIT">Crédit client</option>
                </select></div>
              <button className="primary" type="submit" disabled={Object.keys(cart).length === 0}>Encaisser</button>
            </form>
            <p className="muted">Un montant payé inférieur au total crée une créance client suivie dans le tableau de bord.</p>
          </section>
        </div>
      )}

      {tab === "Produits & stock" && (
        <>
          <section className="card">
            <h2>Ajouter un produit</h2>
            <form className="row" onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const ok = await post("/api/products", {
                shopId, name: f.get("name"), category: f.get("category"),
                cost: f.get("cost"), price: f.get("price"), stock: f.get("stock"),
              }, "Produit ajouté au stock.");
              if (ok) e.currentTarget.reset();
            }}>
              <div className="field"><label>Nom</label><input name="name" required placeholder="Ex. Huile 1 L" /></div>
              <div className="field"><label>Catégorie</label><input name="category" defaultValue="Alimentation" /></div>
              <div className="field"><label>Prix d&apos;achat ($)</label><input name="cost" type="number" step="0.01" min="0" required /></div>
              <div className="field"><label>Prix de vente ($)</label><input name="price" type="number" step="0.01" min="0" required /></div>
              <div className="field"><label>Stock initial</label><input name="stock" type="number" min="0" defaultValue="0" /></div>
              <button className="primary" type="submit">Ajouter</button>
            </form>
          </section>
          <section className="card" style={{ marginTop: 16 }}>
            <h2>Stock — boutique sélectionnée</h2>
            <table><thead><tr><th>Produit</th><th>Catégorie</th><th>Achat</th><th>Vente</th><th>Marge</th><th>Stock</th></tr></thead>
              <tbody>{products.map((p) => (
                <tr key={p.id}><td>{p.name}</td><td>{p.category}</td><td>{formatMoney(p.costCents)}</td>
                  <td>{formatMoney(p.priceCents)}</td><td>{formatMoney(p.priceCents - p.costCents)}</td>
                  <td><span className={`pill ${p.stock === 0 ? "bad" : p.stock <= p.lowStockAt ? "warn" : "ok"}`}>{p.stock}</span></td></tr>
              ))}</tbody></table>
          </section>
        </>
      )}

      {tab === "Finance" && (
        <>
          <div className="grid kpis">
            <div className="card kpi"><div className="label">Chiffre d&apos;affaires</div><div className="value">{formatMoney(k.revenueCents)}</div></div>
            <div className="card kpi"><div className="label">Dépenses</div><div className="value">{formatMoney(k.expensesCents)}</div></div>
            <div className="card kpi hero"><div className="label">Bénéfice estimé</div><div className="value">{formatMoney(k.profitCents)}</div></div>
            <div className="card kpi"><div className="label">Créances</div><div className="value">{formatMoney(k.receivablesCents)}</div></div>
          </div>
          <section className="card" style={{ marginTop: 16 }}>
            <h2>Enregistrer une dépense</h2>
            <form className="row" onSubmit={async (e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const ok = await post("/api/expenses", {
                shopId, label: f.get("label"), category: f.get("category"), amount: f.get("amount"),
              }, "Dépense enregistrée, bénéfice recalculé.");
              if (ok) e.currentTarget.reset();
            }}>
              <div className="field"><label>Libellé</label><input name="label" required placeholder="Ex. Loyer, transport…" /></div>
              <div className="field"><label>Catégorie</label>
                <select name="category"><option>Loyer</option><option>Transport</option><option>Salaires</option><option>Électricité</option><option>Divers</option></select></div>
              <div className="field"><label>Montant ($)</label><input name="amount" type="number" step="0.01" min="0" required /></div>
              <button className="primary" type="submit">Enregistrer</button>
            </form>
          </section>
          <section className="card" style={{ marginTop: 16 }}>
            <h2>Dépenses récentes — boutique sélectionnée</h2>
            {expenses.length === 0 ? <p className="muted">Aucune dépense enregistrée.</p> : (
              <table><thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th>Montant</th></tr></thead>
                <tbody>{expenses.map((e) => (
                  <tr key={e.id}><td>{new Date(e.createdAt).toLocaleDateString("fr-FR")}</td><td>{e.label}</td><td>{e.category}</td><td>{formatMoney(e.amountCents)}</td></tr>
                ))}</tbody></table>
            )}
          </section>
        </>
      )}

      {tab === "Sécurité" && (
        <div className="grid two">
          <section className="card">
            <h2>Centre d&apos;alertes</h2>
            <p className="muted">Chaque baisse de stock doit être expliquée : vente, transfert ou sortie motivée.
              Une alerte signale une anomalie à vérifier — elle ne prouve pas une fraude.</p>
            {state.alerts.length === 0 ? <p className="muted">Aucune alerte ouverte.</p> :
              state.alerts.map((a) => (
                <p key={a.id}><span className={`pill ${a.level === "CRITICAL" ? "bad" : "warn"}`}>{a.level}</span>{" "}
                  <strong>{a.title}</strong><br /><span className="muted">{a.detail} — {new Date(a.createdAt).toLocaleString("fr-FR")}</span></p>
              ))}
          </section>
          <section className="card">
            <h2>Journal d&apos;audit</h2>
            <p className="muted">Trace des opérations sensibles. Aucune suppression : les corrections laissent une trace.</p>
            <table><thead><tr><th>Action</th><th>Détail</th><th>Date</th></tr></thead>
              <tbody>{state.audit.slice(0, 15).map((a) => (
                <tr key={a.id}><td><span className="pill ok">{a.action}</span></td><td>{a.detail}</td>
                  <td>{new Date(a.createdAt).toLocaleString("fr-FR")}</td></tr>
              ))}</tbody></table>
          </section>
        </div>
      )}

      {tab === "Offres" && (
        <>
          <h2>Des offres qui grandissent avec votre entreprise</h2>
          <p className="muted">Grille issue du plan rentable ShopManager — hypothèses de prix à tester sur le terrain.
            La sécurité de base est incluse dès l&apos;offre gratuite.</p>
          <div className="grid plans">
            {PLANS.map((p) => (
              <section key={p.name} className={`card plan ${p.featured ? "featured" : ""}`}>
                <h3>{p.name}{p.featured ? " · recommandé" : ""}</h3>
                <div className="price">{p.price}</div>
                <div className="muted">{p.per}</div>
                <ul>{p.features.map((f) => <li key={f}>{f}</li>)}</ul>
              </section>
            ))}
          </div>
        </>
      )}

      <footer>
        ShopManager — vente, stock, finance, sécurité anti-pertes, multi-boutiques.
        Les paiements mobile money sont ici <strong>enregistrés manuellement</strong> :
        aucune intégration M-Pesa, Airtel Money ou Orange Money n&apos;est confirmée à ce stade.
      </footer>
    </main>
  );
}
