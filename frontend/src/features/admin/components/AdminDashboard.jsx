import React, { useState } from "react";
import MainLayout from "../../../components/layout/MainLayout";
import { StatCard } from "../../dashboard/components/StatCard";
import UserManagement from "./UserManagement";
import EventManagement from "./EventManagement";
import AdminTrust from "../../trust/AdminTrust";
import CategoryManagement from "./CategoryManagement";
import { useAdminStats } from "../../../hooks/useAdmin";
import { BarChart3, Calendar, Download, Grid, Loader2, Megaphone, ShieldCheck, Users } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import UserCards from "./UserCards";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { downloadAdminReport } from "../../../services/dashboardService";
import { Button } from "@/components/ui/button";
import { t } from "@/i18n";

const AdminDashboard = () => {
  const [params] = useSearchParams();
  const {
    data: stats,
    isLoading: isLoadingStats,
    isError: isStatsError,
    error: statsError,
  } = useAdminStats();
  const [activeTab, setActiveTab] = useState(params.get("tab") === "trust" ? "trust" : "stats");
  const [isDownloading, setIsDownloading] = useState(false);

  const TABS = [
    { id: "stats", label: t("Statistiques"), icon: BarChart3 },
    { id: "users", label: t("Utilisateurs"), icon: Users },
    { id: "events", label: t("Événements"), icon: Calendar },
    { id: "categories", label: t("Catégories"), icon: Grid },
    { id: "trust", label: t("Confiance"), icon: ShieldCheck },
  ];

  /**
   * Handles the download of the admin report in PDF or CSV format.
   */
  const handleDownload = async (format) => {

    setIsDownloading(true);
    try {
      await downloadAdminReport(format);
    } catch (error) {
      console.error("Erreur lors du téléchargement du rapport:", error);
      alert(t("Le téléchargement a échoué."));
    } finally {
      setIsDownloading(false);
    }
  };

  return (
    <MainLayout>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-500">{t("Administration")}</p>
          <h1 className="page-title">{t("Vue d'ensemble")}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm"><Link to="/admin/relais"><Megaphone className="h-4 w-4" />{" "}{t("Événements relayés")}</Link></Button>
          {["pdf", "csv"].map((format) => (
            <Button key={format} type="button" disabled={isDownloading} onClick={() => handleDownload(format)} variant="outline" size="sm">
              {isDownloading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{" "}{t("Rapport")}{" "}{format.toUpperCase()}
            </Button>
          ))}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={setActiveTab} className="mt-6">
        <TabsList className="no-scrollbar w-full justify-start overflow-x-auto sm:w-auto">
          {TABS.map(({ id, label, icon: Icon }) => (
            <TabsTrigger key={id} value={id}>
              <Icon /> {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="mt-6">
        {activeTab === "stats" && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {isLoadingStats ? (
                [0, 1, 2, 3].map((i) => <div key={i} className="h-28 animate-pulse rounded-2xl bg-ink-100" />)
              ) : isStatsError ? (
                <p className="col-span-full rounded-xl bg-red-50 p-4 text-sm text-red-700">{t("Erreur :")}{" "}{statsError?.message}</p>
              ) : (
                <>
                  <StatCard highlight title={t("Événements")} value={stats?.totalEvents ?? 0} icon={Calendar} hint={t("Publiés")} />
                  <StatCard title={t("Inscriptions")} value={stats?.totalRegistrations ?? 0} icon={Users} hint={t("Toutes plateformes")} />
                  <StatCard title={t("Entrées validées")} value={stats?.qrValidated ?? 0} icon={ShieldCheck} hint={t("Billets scannés")} />
                  <StatCard title={t("Inscrits / événement")} value={Number(stats?.avgPerEvent || 0).toFixed(1)} icon={BarChart3} hint={t("Moyenne")} />
                </>
              )}
            </div>
            <section>
              <h2 className="section-title mb-3">{t("Utilisateurs par rôle")}</h2>
              <UserCards />
            </section>
          </div>
        )}
        {activeTab === "users" && <UserManagement />}
        {activeTab === "events" && <EventManagement />}
        {activeTab === "trust" && <AdminTrust />}
        {activeTab === "categories" && <CategoryManagement />}
      </div>
    </MainLayout>
  );
};

export default AdminDashboard;
