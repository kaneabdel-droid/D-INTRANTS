"use client";

import { useState, useRef } from "react";
import {
  Smartphone,
  CreditCard,
  Copy,
  Check,
  Pencil,
  Trash2,
  Upload,
  QrCode,
  X,
  PlusCircle,
} from "lucide-react";
import {
  CompteMarchandDirect,
  saveCompteMarchandDirect,
  supprimerCompteMarchandDirect,
} from "@/lib/paiement-direct-storage";

function resizeQrImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 420;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas indisponible"));
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => reject(new Error("Image QR invalide"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Lecture impossible"));
    reader.readAsDataURL(file);
  });
}

export function ComptesMarchandsDirectsTab({
  comptes,
  onRefresh,
}: {
  comptes: CompteMarchandDirect[];
  onRefresh: () => void;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [editing, setEditing] = useState<CompteMarchandDirect | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleCopy = async (text: string, key: string) => {
    if (!text.trim() || !navigator.clipboard) return;
    await navigator.clipboard.writeText(text.trim());
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setEditError(null);
    try {
      const dataUrl = await resizeQrImage(file);
      setEditing({ ...editing, qrCodeImage: dataUrl });
    } catch (err) {
      setEditError(err instanceof Error ? err.message : "Erreur image QR");
    }
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    saveCompteMarchandDirect({
      ...editing,
      nom: editing.nom.trim(),
      numeroOuCode: editing.numeroOuCode.trim(),
      banqueOuOperateur: editing.banqueOuOperateur.trim(),
      pointDeVente: editing.pointDeVente.trim(),
      ribOuIban: editing.ribOuIban?.trim() || undefined,
      instructions: editing.instructions?.trim() || undefined,
      qrCodeImage: editing.qrCodeImage || undefined,
    });
    setEditing(null);
    onRefresh();
  };

  const handleDelete = (c: CompteMarchandDirect) => {
    if (typeof window !== "undefined" && !window.confirm(`Supprimer le terminal « ${c.nom} » ?`)) return;
    supprimerCompteMarchandDirect(c.id);
    onRefresh();
  };

  return (
    <>
      {comptes.length === 0 ? (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl border border-dashed border-emerald-500/40 bg-emerald-500/5">
            <div>
              <p className="text-sm font-bold text-foreground">
                Aucun compte électronique configuré pour cette base client
              </p>
              <p className="text-xs text-foreground-muted mt-0.5">
                Les cartes ci-dessous sont des exemples en filigrane (non enregistrés). Cliquez pour renseigner vos vrais numéros, RIB et QR Codes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setEditError(null);
                setEditing({
                  id: `cpt-${Date.now()}`,
                  type: "wave",
                  nom: "",
                  numeroOuCode: "",
                  banqueOuOperateur: "",
                  pointDeVente: "Caisse Principale",
                  actif: true,
                  ribOuIban: "",
                  instructions: "",
                });
              }}
              className="shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow-xs transition"
            >
              <PlusCircle className="w-4 h-4" /> Configurer mon premier compte
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 opacity-55 select-none pointer-events-none">
            <div className="relative p-5 rounded-2xl bg-surface border border-dashed border-surface-border space-y-3">
              <span className="absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                Exemple filigrane
              </span>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-sky-500/10 text-sky-600">
                  <Smartphone className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground italic">Ex : Wave Business Caisse</h3>
                  <p className="text-xs text-foreground-muted italic">Wave Business Sénégal</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-raised border border-dashed border-surface-border text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-foreground-muted">Numéro marchand :</span>
                  <span className="font-mono italic text-foreground-muted">+221 77 XXX XX XX</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground-muted">QR Code officiel :</span>
                  <span className="italic text-foreground-muted">Image importée ou générée</span>
                </div>
              </div>
            </div>

            <div className="relative p-5 rounded-2xl bg-surface border border-dashed border-surface-border space-y-3">
              <span className="absolute top-3 right-3 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30">
                Exemple filigrane
              </span>
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground italic">Ex : TPE Bancaire Comptoir</h3>
                  <p className="text-xs text-foreground-muted italic">Banque partenaire (Visa / GIM)</p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-surface-raised border border-dashed border-surface-border text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="text-foreground-muted">Identifiant TPE :</span>
                  <span className="font-mono italic text-foreground-muted">TPE-BANQUE-01</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-foreground-muted">RIB / IBAN :</span>
                  <span className="font-mono italic text-foreground-muted">SN08 SN012 01201 ...</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {comptes.map((c) => (
          <div
            key={c.id}
            className="p-5 rounded-2xl bg-surface border border-surface-border flex flex-col justify-between space-y-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 shrink-0">
                  {c.type === "wave" || c.type === "orange_money" || c.type === "free_money" ? (
                    <Smartphone className="w-5 h-5" />
                  ) : (
                    <CreditCard className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-foreground truncate">{c.nom}</h3>
                  <p className="text-xs text-foreground-muted truncate">{c.banqueOuOperateur}</p>
                </div>
              </div>

              <span
                className={`shrink-0 text-[10px] px-2 py-0.5 rounded-full font-bold ${c.actif
                    ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                    : "bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400"
                  }`}
              >
                {c.actif ? "Actif" : "Inactif"}
              </span>
            </div>

            <div className="flex items-start gap-3">
              <div className="flex-1 p-3 rounded-xl bg-surface-raised border border-surface-border space-y-1.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground-muted">Tél / Code / TPE :</span>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono font-bold text-foreground">{c.numeroOuCode}</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(c.numeroOuCode, `${c.id}-num`)}
                      title="Copier"
                      className="p-0.5 text-foreground-muted hover:text-foreground"
                    >
                      {copiedKey === `${c.id}-num` ? (
                        <Check className="w-3.5 h-3.5 text-emerald-500" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                {c.ribOuIban && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-foreground-muted">RIB / IBAN :</span>
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono font-semibold text-foreground">{c.ribOuIban}</span>
                      <button
                        type="button"
                        onClick={() => handleCopy(c.ribOuIban || "", `${c.id}-rib`)}
                        title="Copier le RIB"
                        className="p-0.5 text-foreground-muted hover:text-foreground"
                      >
                        {copiedKey === `${c.id}-rib` ? (
                          <Check className="w-3.5 h-3.5 text-emerald-500" />
                        ) : (
                          <Copy className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground-muted">Poste / Affectation :</span>
                  <span className="text-foreground">{c.pointDeVente}</span>
                </div>
              </div>

              {c.qrCodeImage && (
                <div className="shrink-0 p-1.5 rounded-xl bg-white border border-surface-border text-center">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={c.qrCodeImage}
                    alt={`QR ${c.nom}`}
                    className="w-16 h-16 object-contain rounded"
                  />
                  <span className="block text-[9px] font-bold text-emerald-700 mt-0.5">QR officiel</span>
                </div>
              )}
            </div>

            {c.instructions && (
              <p className="text-[11px] text-foreground-muted italic leading-relaxed">
                « {c.instructions} »
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-surface-border">
              <button
                type="button"
                onClick={() => {
                  setEditError(null);
                  setEditing({ ...c });
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-surface-border text-xs font-semibold text-foreground hover:bg-black/5 dark:hover:bg-white/5 transition"
              >
                <Pencil className="w-3.5 h-3.5" /> Configurer / Modifier
              </button>
              <button
                type="button"
                onClick={() => handleDelete(c)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-danger/30 text-xs font-semibold text-danger hover:bg-danger/10 transition"
                title="Supprimer ce terminal"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ))}
      </div>
      )}

      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto"
          onClick={() => setEditing(null)}
        >
          <div
            className="bg-surface border border-surface-border rounded-3xl p-6 max-w-lg w-full shadow-2xl space-y-4 my-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-surface-border">
              <h3 className="text-base font-bold text-foreground">
                {editing.nom ? `Configurer « ${editing.nom} »` : "Configurer un compte marchand"}
              </h3>
              <button type="button" onClick={() => setEditing(null)}>
                <X className="w-5 h-5 text-foreground-muted" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
              {editError && (
                <div className="p-2.5 rounded-xl bg-danger/10 border border-danger/20 text-danger">
                  {editError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-foreground-muted mb-1">Type de Terminal</label>
                  <select
                    value={editing.type}
                    onChange={(e) => setEditing({ ...editing, type: e.target.value as CompteMarchandDirect["type"] })}
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground"
                  >
                    <option value="wave">Wave Business</option>
                    <option value="orange_money">Orange Money Pro</option>
                    <option value="tpe_banque">TPE Bancaire Physique</option>
                    <option value="free_money">Free Money Pro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-foreground-muted mb-1">Statut</label>
                  <select
                    value={editing.actif ? "1" : "0"}
                    onChange={(e) => setEditing({ ...editing, actif: e.target.value === "1" })}
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground"
                  >
                    <option value="1">Actif au comptoir</option>
                    <option value="0">Inactif</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-foreground-muted mb-1">Libellé du compte / terminal</label>
                <input
                  value={editing.nom}
                  onChange={(e) => setEditing({ ...editing, nom: e.target.value })}
                  required
                  placeholder="Ex: Wave Caisse 1 ou TPE CBAO"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground"
                />
              </div>

              <div>
                <label className="block text-foreground-muted mb-1">
                  Numéro téléphone marchand / Code marchand / Identifiant TPE
                </label>
                <input
                  value={editing.numeroOuCode}
                  onChange={(e) => setEditing({ ...editing, numeroOuCode: e.target.value })}
                  required
                  placeholder="Ex: +221 77 XXX XX XX, 672910 ou TPE-01"
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground font-mono"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-foreground-muted mb-1">Banque ou Opérateur</label>
                  <input
                    value={editing.banqueOuOperateur}
                    onChange={(e) => setEditing({ ...editing, banqueOuOperateur: e.target.value })}
                    required
                    placeholder="Ex: Wave, Orange Money, CBAO..."
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-foreground-muted mb-1">RIB / IBAN (optionnel)</label>
                  <input
                    value={editing.ribOuIban || ""}
                    onChange={(e) => setEditing({ ...editing, ribOuIban: e.target.value })}
                    placeholder="Ex: SN08 SN012 01201..."
                    className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-foreground-muted mb-1">Poste / Point de vente</label>
                <input
                  value={editing.pointDeVente}
                  onChange={(e) => setEditing({ ...editing, pointDeVente: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl bg-surface border border-surface-border text-foreground"
                />
              </div>

              <div className="p-3.5 rounded-2xl bg-surface-raised border border-surface-border space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-emerald-600" /> Image de votre QR Code marchand officiel
                  </span>
                  {editing.qrCodeImage && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditing({ ...editing, qrCodeImage: undefined });
                        if (fileInputRef.current) fileInputRef.current.value = "";
                      }}
                      className="text-danger font-semibold hover:underline"
                    >
                      Retirer
                    </button>
                  )}
                </div>

                {editing.qrCodeImage ? (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={editing.qrCodeImage}
                      alt="Aperçu QR marchand"
                      className="w-24 h-24 rounded-xl bg-white p-1 border border-surface-border object-contain"
                    />
                    <div className="space-y-1 text-foreground-muted">
                      <p className="text-emerald-600 dark:text-emerald-400 font-semibold">QR Code officiel prêt !</p>
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1 text-primary font-semibold hover:underline"
                      >
                        <Upload className="w-3.5 h-3.5" /> Remplacer l&apos;image
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-[11px] text-foreground-muted">
                      Importez votre autocollant QR Wave ou Orange Money (sinon un QR dynamique est généré automatiquement).
                    </p>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="shrink-0 inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-surface-border bg-surface text-foreground font-semibold hover:bg-black/5"
                    >
                      <Upload className="w-3.5 h-3.5" /> Importer QR
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditing(null)}
                  className="flex-1 py-2.5 rounded-xl border border-surface-border text-foreground font-semibold"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                >
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

