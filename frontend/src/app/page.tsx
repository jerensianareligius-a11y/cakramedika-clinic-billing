"use client";

import React, { useEffect, useState } from "react";
const API_URL = "https://cakramedika-clinic-billing-production.up.railway.app/api/v1";



const VISIT_ID = "VIS-001";

export default function CakraMedikaApp() {
  const [tab, setTab] = useState<"billing" | "poli" | "admin">("billing");
  const [data, setData] = useState<any>(null);
  const [features, setFeatures] = useState<any[]>([]);
  const [outcomes, setOutcomes] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const [payAmount, setPayAmount] = useState("150000");
  const [newAmount, setNewAmount] = useState("250000");
  const [replaceReason, setReplaceReason] = useState("Revisi resep obat");
  const [adjType, setAdjType] = useState("REFUND");
  const [adjDir, setAdjDir] = useState<"INCREASE" | "DECREASE">("DECREASE");
  const [adjAmount, setAdjAmount] = useState("30000");
  const [adjReason, setAdjReason] = useState("");
  const [adjProof, setAdjProof] = useState("");
  const [rxItems, setRxItems] = useState("Amoxicillin 500mg, Paracetamol");
  const [rxCost, setRxCost] = useState("85000");

  const loadData = async () => {
    try {
      const [a, f, o] = await Promise.all([
        fetch(`${API_URL}/billing/accounts/${VISIT_ID}`),
        fetch(`${API_URL}/admin/features`),
        fetch(`${API_URL}/admin/integration-outcomes`),
      ]);
      if (a.ok) setData(await a.json());
      if (f.ok) setFeatures(await f.json());
      if (o.ok) setOutcomes(await o.json());
    } catch (e) {
      console.error(e);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const resetAlert = () => {
    setErrorMsg(null);
    setOkMsg(null);
  };

  const handlePay = async (billId: string) => {
    resetAlert();
    const res = await fetch(`${API_URL}/billing/bills/${billId}/pay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ requestId: `REQ-${Date.now()}`, amount: Number(payAmount) }),
    });
    const json = await res.json();
    if (!res.ok) setErrorMsg(json.message);
    else {
      setOkMsg("Pembayaran berhasil dicatat!");
      loadData();
    }
  };

  const handleReplace = async (billId: string) => {
    resetAlert();
    const res = await fetch(`${API_URL}/billing/bills/${billId}/cancel-replace`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ newAmount: Number(newAmount), reason: replaceReason }),
    });
    const json = await res.json();
    if (!res.ok) setErrorMsg(json.message);
    else {
      setOkMsg("Tagihan lama dibatalkan & tagihan pengganti terbit!");
      loadData();
    }
  };

  const handleAdj = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAlert();
    const res = await fetch(`${API_URL}/billing/accounts/${VISIT_ID}/adjustments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: adjType,
        direction: adjDir,
        amount: Number(adjAmount),
        reason: adjReason,
        proofUrl: adjProof,
      }),
    });
    const json = await res.json();
    if (!res.ok) setErrorMsg(json.message);
    else {
      setOkMsg("Catatan Manual berhasil disimpan!");
      setAdjReason("");
      setAdjProof("");
      loadData();
    }
  };

  const handleRx = async (e: React.FormEvent) => {
    e.preventDefault();
    resetAlert();
    const res = await fetch(`${API_URL}/poli/visits/${VISIT_ID}/prescriptions`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ items: rxItems, totalCost: Number(rxCost) }),
    });
    const json = await res.json();
    if (!res.ok) {
      setErrorMsg(`[HTTP ${res.status}] ${json.message}`);
      loadData();
    } else {
      setOkMsg("Resep terkirim ke Farmasi & tagihan otomatis ditambahkan!");
      loadData();
    }
  };

  const handleToggle = async (key: string, enabled: boolean) => {
    resetAlert();
    const res = await fetch(`${API_URL}/admin/features/${key}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enabled: !enabled }),
    });
    if (res.ok) {
      setOkMsg(`Modul '${key}' diperbarui!`);
      loadData();
    }
  };

  const activeBill = data?.visit?.bills?.find((b: any) => b.status === "APPROVED");

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800">
      <header className="bg-teal-700 text-white p-4 shadow flex flex-wrap justify-between items-center gap-4">
        <div>
          <h1 className="text-lg font-bold">CAKRAMEDIKA CLINIC & BILLING</h1>
          <p className="text-xs text-teal-100">Billing Account Ledger (PRD-001) & Integration Gating (PRD-002)</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => { resetAlert(); setTab("billing"); }} className={`px-3 py-1.5 rounded text-sm ${tab === "billing" ? "bg-white text-teal-800 font-bold" : "bg-teal-600"}`}>1. Buku Besar Tagihan</button>
          <button onClick={() => { resetAlert(); setTab("poli"); }} className={`px-3 py-1.5 rounded text-sm ${tab === "poli" ? "bg-white text-teal-800 font-bold" : "bg-teal-600"}`}>2. Poli & Resep</button>
          <button onClick={() => { resetAlert(); setTab("admin"); }} className={`px-3 py-1.5 rounded text-sm ${tab === "admin" ? "bg-white text-teal-800 font-bold" : "bg-teal-600"}`}>3. Feature Gating</button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-5">
        {errorMsg && <div className="bg-red-100 border-l-4 border-red-600 text-red-800 p-4 rounded text-sm font-medium">{errorMsg}</div>}
        {okMsg && <div className="bg-emerald-100 border-l-4 border-emerald-600 text-emerald-800 p-4 rounded text-sm font-medium">{okMsg}</div>}

        {tab === "billing" && data && (
          <div className="space-y-5">
            <div className="bg-white p-5 rounded shadow-sm border">
              <h2 className="text-xl font-bold">{data.visit.patient.fullName} ({data.visit.patient.medicalRecordNo})</h2>
              <p className="text-sm text-slate-500 mb-4">Kunjungan: {data.visit.id} | {data.visit.polyclinicName} | Status: {data.visit.status}</p>
              <div className="grid grid-cols-3 gap-4 text-center">
                <div className="p-3 bg-slate-50 rounded border"><div className="text-xs text-slate-500">Total Debit</div><div className="font-bold text-lg">Rp {data.summary.totalDebit.toLocaleString("id-ID")}</div></div>
                <div className="p-3 bg-slate-50 rounded border"><div className="text-xs text-slate-500">Total Kredit</div><div className="font-bold text-lg text-emerald-700">Rp {data.summary.totalCredit.toLocaleString("id-ID")}</div></div>
                <div className="p-3 bg-amber-50 rounded border border-amber-200"><div className="text-xs text-slate-500">Saldo Akhir</div><div className="font-bold text-lg">Rp {Math.abs(data.summary.balance).toLocaleString("id-ID")} ({data.summary.balance > 0 ? "Kurang" : data.summary.balance < 0 ? "Lebih" : "Lunas"})</div></div>
              </div>
            </div>

            {activeBill && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-white p-4 rounded shadow-sm border space-y-2">
                  <h3 className="font-bold text-sm">Bayar Tagihan Aktif #{activeBill.version} (Rp {activeBill.totalAmount.toLocaleString("id-ID")})</h3>
                  <div className="flex gap-2">
                    <input type="number" value={payAmount} onChange={(e) => setPayAmount(e.target.value)} className="border rounded px-3 py-1.5 text-sm w-full" />
                    <button onClick={() => handlePay(activeBill.id)} className="bg-teal-600 text-white px-4 py-1.5 rounded text-sm">Bayar</button>
                  </div>
                </div>
                <div className="bg-white p-4 rounded shadow-sm border space-y-2">
                  <h3 className="font-bold text-sm">Batalkan & Ganti Tagihan #{activeBill.version}</h3>
                  <div className="flex gap-2">
                    <input type="number" value={newAmount} onChange={(e) => setNewAmount(e.target.value)} className="border rounded px-2 py-1.5 text-sm w-1/3" />
                    <input type="text" value={replaceReason} onChange={(e) => setReplaceReason(e.target.value)} className="border rounded px-2 py-1.5 text-sm w-2/3" />
                  </div>
                  <button onClick={() => handleReplace(activeBill.id)} className="bg-amber-600 text-white px-4 py-1.5 rounded text-sm w-full">Batalkan & Terbitkan Pengganti</button>
                </div>
              </div>
            )}

            <div className="bg-white p-5 rounded shadow-sm border">
              <h3 className="font-bold mb-3">Buku Besar Jurnal (Immutable Ledger)</h3>
              <table className="w-full text-sm text-left border-collapse">
                <thead><tr className="border-b bg-slate-50"><th className="p-2">Waktu</th><th className="p-2">Keterangan</th><th className="p-2 text-right">Debit</th><th className="p-2 text-right">Kredit</th></tr></thead>
                <tbody>
                  {data.visit.journals.map((j: any) => (
                    <tr key={j.id} className="border-b"><td className="p-2 text-xs">{new Date(j.createdAt).toLocaleTimeString("id-ID")}</td><td className="p-2">{j.description}</td><td className="p-2 text-right">{j.debit > 0 ? `Rp ${j.debit.toLocaleString("id-ID")}` : "-"}</td><td className="p-2 text-right text-emerald-700">{j.credit > 0 ? `Rp ${j.credit.toLocaleString("id-ID")}` : "-"}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>

            <form onSubmit={handleAdj} className="bg-white p-5 rounded shadow-sm border space-y-3">
              <h3 className="font-bold">Catatan Penyesuaian Manual (BR-05)</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                <select value={adjType} onChange={(e) => setAdjType(e.target.value)} className="border rounded px-2 py-1.5 text-sm">
                  <option value="REFUND">REFUND</option>
                  <option value="BPJS_DISCREPANCY">Klaim BPJS</option>
                  <option value="CORRECTION">Koreksi</option>
                </select>
                <select value={adjDir} onChange={(e) => setAdjDir(e.target.value as any)} className="border rounded px-2 py-1.5 text-sm">
                  <option value="DECREASE">Kurangi Saldo</option>
                  <option value="INCREASE">Tambah Saldo</option>
                </select>
                <input type="number" value={adjAmount} onChange={(e) => setAdjAmount(e.target.value)} className="border rounded px-2 py-1.5 text-sm" placeholder="Nominal" />
                <input type="text" value={adjProof} onChange={(e) => setAdjProof(e.target.value)} className="border rounded px-2 py-1.5 text-sm" placeholder="URL Bukti (Wajib REFUND)" />
              </div>
              <div className="flex gap-2">
                <input type="text" value={adjReason} onChange={(e) => setAdjReason(e.target.value)} className="border rounded px-3 py-1.5 text-sm w-full" placeholder="Alasan wajib diisi..." />
                <button type="submit" className="bg-slate-800 text-white px-4 py-1.5 rounded text-sm whitespace-nowrap">Simpan Catatan</button>
              </div>
            </form>
          </div>
        )}

        {tab === "poli" && (
          <form onSubmit={handleRx} className="bg-white p-5 rounded shadow-sm border space-y-4">
            <h2 className="font-bold text-lg">Poli Rawat Jalan → Kirim Resep ke Farmasi</h2>
            <p className="text-sm text-slate-500">Dilindungi oleh Integration Gate modul <strong>pharmacy</strong>.</p>
            <div><label className="text-xs font-bold">Obat Resep</label><input type="text" value={rxItems} onChange={(e) => setRxItems(e.target.value)} className="border rounded px-3 py-2 text-sm w-full" /></div>
            <div><label className="text-xs font-bold">Biaya Obat (Rp)</label><input type="number" value={rxCost} onChange={(e) => setRxCost(e.target.value)} className="border rounded px-3 py-2 text-sm w-full" /></div>
            <button type="submit" className="bg-teal-600 text-white px-4 py-2 rounded text-sm font-bold">Kirim Resep ke Farmasi</button>
          </form>
        )}

        {tab === "admin" && (
          <div className="space-y-5">
            <div className="bg-white p-5 rounded shadow-sm border space-y-3">
              <h2 className="font-bold text-lg">Manajemen Modul & Feature Toggle (PRD-002)</h2>
              {features.map((f) => (
                <div key={f.key} className="flex justify-between items-center p-3 border rounded">
                  <div><span className="font-bold">{f.name}</span> <span className="text-xs text-slate-400">({f.key})</span></div>
                  <div className="flex items-center gap-3">
                    <span className={`text-xs font-bold ${f.enabled ? "text-emerald-700" : "text-red-600"}`}>{f.enabled ? "AKTIF" : "NONAKTIF"}</span>
                    <button onClick={() => handleToggle(f.key, f.enabled)} className="px-3 py-1 bg-slate-800 text-white rounded text-xs">{f.enabled ? "Matikan" : "Aktifkan"}</button>
                  </div>
                </div>
              ))}
            </div>
            <div className="bg-white p-5 rounded shadow-sm border space-y-2">
              <h3 className="font-bold">Log Audit Integration Gate (integration_outcomes)</h3>
              {outcomes.length === 0 ? <p className="text-sm text-slate-400">Belum ada blokir transaksi.</p> : outcomes.map((o) => (
                <div key={o.id} className="text-xs p-2 bg-red-50 border border-red-200 rounded flex justify-between">
                  <span><strong>{o.integrationId}</strong> → Modul: {o.featureKey}</span>
                  <span className="font-bold text-red-700">{o.outcome}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
