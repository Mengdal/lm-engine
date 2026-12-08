'use client';

import * as React from 'react';
import {
  Network,
  Plus,
  RefreshCw,
  Trash2,
  Edit2,
  ExternalLink,
  Search,
  AlertTriangle,
  Play,
  Layers,
  Sliders,
  Send,
} from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout';
import { useT, useI18n, toShortLang } from '@/lib/i18n';
import { ConfirmDialog } from '@/components/common';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet';
import { ConnectionModal } from '@/components/connectors/connection-modal';
import { ConfKeyModal } from '@/components/connectors/conf-key-modal';
import { ConnectorIcon } from '@/components/connectors/connector-icon';
import { i18nLabel } from '@/components/connectors/property-form';
import { ekuiperClient } from '@/lib/ekuiper/client';
import { isConnectorTypeVisible } from '@/lib/ekuiper/connector-catalog';
import type { MetadataItem } from '@/lib/ekuiper/types';
import { useServerStore } from '@/stores/server-store';

interface SharedConnection {
  id: string;
  typ: string;
  props: Record<string, unknown>;
  status?: string;
  err?: string;
  refCount?: number;
}

interface ConfKeyItem {
  id: string;
  name: string;
  type: string;
  category: 'sources' | 'sinks';
}


function parseConfKeyResources(data: any): { sources: ConfKeyItem[]; sinks: ConfKeyItem[] } {
  const result: { sources: ConfKeyItem[]; sinks: ConfKeyItem[] } = {
    sources: [],
    sinks: [],
  };

  if (!data || typeof data !== 'object') return result;

  const processCategory = (categoryData: any, category: 'sources' | 'sinks') => {
    if (!categoryData) return;
    if (Array.isArray(categoryData)) {
      categoryData.forEach((item, index) => {
        if (!item || typeof item !== 'object') return;
        if ('name' in item && 'type' in item) {
          result[category].push({
            id: `${category}-${item.type}-${item.name}-${index}`,
            name: String(item.name),
            type: String(item.type),
            category,
          });
        } else {
          // Format: { confKeyName: "connectorType" }
          Object.entries(item).forEach(([confKey, connType]) => {
            result[category].push({
              id: `${category}-${connType}-${confKey}-${index}`,
              name: confKey,
              type: String(connType),
              category,
            });
          });
        }
      });
    } else if (typeof categoryData === 'object') {
      // Format: { connectorType: ["conf1", "conf2"] }
      Object.entries(categoryData).forEach(([connType, keys]) => {
        if (Array.isArray(keys)) {
          keys.forEach((k, idx) => {
            result[category].push({
              id: `${category}-${connType}-${k}-${idx}`,
              name: String(k),
              type: connType,
              category,
            });
          });
        }
      });
    }
  };

  processCategory(data.sources, 'sources');
  processCategory(data.sinks, 'sinks');

  return result;
}

export default function ConnectionsPage() {
  const t = useT();
  const { locale } = useI18n();
  const lang = toShortLang(locale);
  const { servers, activeServerId } = useServerStore();
  const active = servers.find((node) => node.id === activeServerId);

  const [activeTab, setActiveTab] = React.useState<'connections' | 'sources' | 'sinks'>('connections');
  const [catalogOpen, setCatalogOpen] = React.useState(false);
  const [catalogTab, setCatalogTab] = React.useState<'sources' | 'sinks'>('sources');
  const [loading, setLoading] = React.useState(false);

  // Shared Connections State
  const [connections, setConnections] = React.useState<SharedConnection[]>([]);
  const [connModalOpen, setConnModalOpen] = React.useState(false);
  const [editingConn, setEditingConn] = React.useState<SharedConnection | null>(null);
  const [deleteConn, setDeleteConn] = React.useState<SharedConnection | null>(null);
  const [testingConnId, setTestingConnId] = React.useState<string | null>(null);

  // ConfKeys State
  const [sourceConfKeys, setSourceConfKeys] = React.useState<ConfKeyItem[]>([]);
  const [sinkConfKeys, setSinkConfKeys] = React.useState<ConfKeyItem[]>([]);
  const [confKeySearch, setConfKeySearch] = React.useState('');
  const [confKeyTypeFilter, setConfKeyTypeFilter] = React.useState('all');

  const [confKeyModalOpen, setConfKeyModalOpen] = React.useState(false);
  const [confKeyModalCategory, setConfKeyModalCategory] = React.useState<'sources' | 'sinks'>('sources');
  const [confKeyModalType, setConfKeyModalType] = React.useState<string | undefined>(undefined);
  const [confKeyModalName, setConfKeyModalName] = React.useState<string | undefined>(undefined);
  const [confKeyModalIsEdit, setConfKeyModalIsEdit] = React.useState(false);
  const [deleteConfKey, setDeleteConfKey] = React.useState<ConfKeyItem | null>(null);

  // Catalog State
  const [sources, setSources] = React.useState<MetadataItem[]>([]);
  const [sinks, setSinks] = React.useState<MetadataItem[]>([]);
  const [catalogSearch, setCatalogSearch] = React.useState('');

  const loadData = React.useCallback(async () => {
    if (!active) return;
    setLoading(true);
    try {
      const [connData, sourceData, sinkData, resData] = await Promise.all([
        ekuiperClient.listConnections().catch(() => []),
        ekuiperClient.listSourceMetadata().catch(() => []),
        ekuiperClient.listSinkMetadata().catch(() => []),
        ekuiperClient.getConfigKeyResources().catch(() => null),
      ]);

      setConnections(Array.isArray(connData) ? connData : []);
      setSources(
        Array.isArray(sourceData)
          ? sourceData.filter((item) => isConnectorTypeVisible(String(item.name || item.type || '')))
          : [],
      );
      setSinks(
        Array.isArray(sinkData)
          ? sinkData.filter((item) => isConnectorTypeVisible(String(item.name || item.type || '')))
          : [],
      );

      const parsedConfKeys = parseConfKeyResources(resData);
      setSourceConfKeys(
        parsedConfKeys.sources.filter((item) => isConnectorTypeVisible(item.type)),
      );
      setSinkConfKeys(
        parsedConfKeys.sinks.filter((item) => isConnectorTypeVisible(item.type)),
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('page.failedLoadConnectorResources'));
    } finally {
      setLoading(false);
    }
  }, [active]);

  React.useEffect(() => {
    void loadData();
  }, [loadData]);

  // Shared Connection Actions
  const handleOpenCreateConn = () => {
    setEditingConn(null);
    setConnModalOpen(true);
  };

  const handleOpenEditConn = async (conn: SharedConnection) => {
    try {
      const detail = await ekuiperClient.getConnection(conn.id);
      setEditingConn({
        id: conn.id,
        typ: detail.typ || conn.typ,
        props: detail.props || conn.props || {},
      });
      setConnModalOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('page.failedLoadConnectionDetails'));
    }
  };

  const handleTestConnection = async (conn: SharedConnection) => {
    setTestingConnId(conn.id);
    try {
      const res = await ekuiperClient.testConnection('connections', conn.typ, conn.props || {});
      if (res.success) {
        toast.success(t('page.connectionReachable', { id: conn.id }));
      } else {
        toast.error(t('page.connectionTestErr', { id: conn.id, error: res.error || res.message || t('page.unknownError') }));
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('page.connectionTestRequestFailed'));
    } finally {
      setTestingConnId(null);
    }
  };

  const handleDeleteConn = async () => {
    if (!deleteConn) return;
    try {
      await ekuiperClient.deleteConnection(deleteConn.id);
      toast.success(t('page.sharedConnectionDeleted', { id: deleteConn.id }));
      setDeleteConn(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('page.failedDeleteConnection'));
    }
  };

  // ConfKey Actions
  const handleOpenAddConfKey = (category: 'sources' | 'sinks', connectorType?: string) => {
    setConfKeyModalCategory(category);
    setConfKeyModalType(connectorType);
    setConfKeyModalName(undefined);
    setConfKeyModalIsEdit(false);
    setConfKeyModalOpen(true);
  };

  const handleOpenEditConfKey = (item: ConfKeyItem) => {
    setConfKeyModalCategory(item.category);
    setConfKeyModalType(item.type);
    setConfKeyModalName(item.name);
    setConfKeyModalIsEdit(true);
    setConfKeyModalOpen(true);
  };

  const handleDeleteConfKey = async () => {
    if (!deleteConfKey) return;
    try {
      await ekuiperClient.deleteConfKey(deleteConfKey.category, deleteConfKey.type, deleteConfKey.name);
      toast.success(
        t(deleteConfKey.category === 'sources' ? 'page.confKeyDeleted' : 'page.sinkTemplateDeleted', { name: deleteConfKey.name })
      );
      setDeleteConfKey(null);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('page.failedDeleteConfiguration'));
    }
  };

  // Filtered lists
  const currentConfKeys = activeTab === 'sinks' ? sinkConfKeys : sourceConfKeys;
  const filteredConfKeys = currentConfKeys.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(confKeySearch.toLowerCase()) ||
      item.type.toLowerCase().includes(confKeySearch.toLowerCase());
    const matchesType = confKeyTypeFilter === 'all' || item.type === confKeyTypeFilter;
    return matchesSearch && matchesType;
  });

  const availableConfKeyTypes = Array.from(new Set(currentConfKeys.map((c) => c.type))).sort();

  const filteredSources = sources.filter((s) => {
    const name = String(s.name ?? s.type ?? '');
    // Search spans both languages: a Chinese user may still type an English term.
    const desc = `${i18nLabel(s.about?.description ?? '', 'en')} ${i18nLabel(s.about?.description ?? '', 'zh')}`;
    return (
      name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      desc.toLowerCase().includes(catalogSearch.toLowerCase())
    );
  });

  const filteredSinks = sinks.filter((s) => {
    const name = String(s.name ?? s.type ?? '');
    const desc = `${i18nLabel(s.about?.description ?? '', 'en')} ${i18nLabel(s.about?.description ?? '', 'zh')}`;
    return (
      name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
      desc.toLowerCase().includes(catalogSearch.toLowerCase())
    );
  });

  const openConnectorCatalog = (tab: 'sources' | 'sinks') => {
    setCatalogTab(tab);
    setCatalogOpen(true);
  };

  const renderConnectorCards = (kind: 'sources' | 'sinks') => {
    const list = kind === 'sources' ? filteredSources : filteredSinks;
    if (list.length === 0) {
      return (
        <div className="col-span-full py-12 text-center text-sm text-muted-foreground">
          {t('extension.noConnectorsMatching', {
            kind: t(kind === 'sources' ? 'page.tabSourceConnectors' : 'page.tabSinkConnectors'),
            query: catalogSearch,
          })}
        </div>
      );
    }
    return list.map((item, index) => {
      const name = String(
        item.name ??
          item.type ??
          t(kind === 'sources' ? 'page.sourceLabel' : 'page.sinkLabel', { index: index + 1 }),
      );
      const desc = i18nLabel(item.about?.description ?? '', lang);
      const helpUrl = i18nLabel(item.about?.helpUrl ?? '', lang);
      const isInstalled = item.about?.installed !== false;
      return (
        <Card key={`${kind}-${name}-${index}`} className="flex flex-col justify-between">
          <CardHeader className="pb-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <CardTitle className="text-base font-mono font-medium flex items-center gap-2">
                  <ConnectorIcon type={name} className="size-4" />
                  {name}
                </CardTitle>
              </div>
              <Badge
                variant={isInstalled ? 'outline' : 'secondary'}
                className="text-[10px] uppercase font-mono"
              >
                {isInstalled ? t('page.installedBadge') : t('page.pluginBadge')}
              </Badge>
            </div>
            <CardDescription className="text-xs line-clamp-3 mt-2">
              {desc ||
                (kind === 'sources'
                  ? t('page.nativeSourceConnector')
                  : t('admin.nativeSinkConnector'))}
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 flex items-center justify-between border-t py-3 text-xs">
            {helpUrl ? (
              <a
                href={helpUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-muted-foreground hover:text-foreground transition-colors"
              >
                <ExternalLink className="size-3.5" />{t('page.docs')}</a>
            ) : (
              <span className="text-muted-foreground">{t('page.internal')}</span>
            )}
            <Button
              variant="secondary"
              size="sm"
              className="h-7 text-xs gap-1"
              onClick={() => {
                setCatalogOpen(false);
                setActiveTab(kind);
                handleOpenAddConfKey(kind, name);
              }}
            >
              <Plus className="size-3" />
              {t('page.configure')}
            </Button>
          </CardContent>
        </Card>
      );
    });
  };

  return (
    <AppLayout title={t('nav.connectionsFull')}>
      <div className="mx-auto max-w-7xl flex flex-col gap-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 border-b pb-5 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">{t('page.connectionsTitle')}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {t('page.connectionsSubtitle')}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={loading}
              className="gap-1.5"
            >
              <RefreshCw className={`size-3.5 ${loading ? 'animate-spin' : ''}`} />{t('page.refreshDashboard')}</Button>
            {activeTab === 'connections' && (
              <Button size="sm" onClick={handleOpenCreateConn} className="gap-1.5">
                <Plus className="size-4" />{t('page.newSharedConnection')}</Button>
            )}
            {activeTab !== 'connections' && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => openConnectorCatalog(activeTab)}
                className="gap-1.5"
                data-testid="browse-connectors"
              >
                <Layers className="size-3.5" />{t('page.browseConnectors')}</Button>
            )}
            {activeTab === 'sources' && (
              <Button size="sm" onClick={() => handleOpenAddConfKey('sources')} className="gap-1.5">
                <Plus className="size-4" />{t('page.newSourceConfKey')}</Button>
            )}
            {activeTab === 'sinks' && (
              <Button size="sm" onClick={() => handleOpenAddConfKey('sinks')} className="gap-1.5">
                <Plus className="size-4" />{t('page.newSinkTemplate')}</Button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onValueChange={(value) => setActiveTab(value as 'connections' | 'sources' | 'sinks')}
        >
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="connections" className="gap-2">
              <Network className="size-4" />
              {t('page.tabSharedConnections')} ({connections.length})
            </TabsTrigger>
            <TabsTrigger value="sources" className="gap-2">
              <Sliders className="size-4" />
              {t('page.tabSourceConfKeys')} ({sourceConfKeys.length})
            </TabsTrigger>
            <TabsTrigger value="sinks" className="gap-2">
              <Send className="size-4" />
              {t('page.tabSinkTemplates')} ({sinkConfKeys.length})
            </TabsTrigger>
          </TabsList>

          {/* TAB 1: Shared Connections */}
          <TabsContent value="connections" className="mt-6 flex flex-col gap-4">
            <Card>
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-base font-medium">{t('page.configuredShared')}</CardTitle>
                    <CardDescription className="text-xs">
                      {t('page.sharedInstancesHint')}
                    </CardDescription>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                {connections.length === 0 ? (
                  <div className="flex flex-col items-center justify-center p-12 text-center">
                    <Network className="size-10 text-muted-foreground/40 mb-3" />
                    <p className="text-sm font-medium text-foreground">{t('page.noSharedConnections')}</p>
                    <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                      {t('page.sharedDecoupleHint')}
                    </p>
                    <Button size="sm" onClick={handleOpenCreateConn} className="mt-4 gap-1.5">
                      <Plus className="size-3.5" />{t('page.createFirstConnection')}</Button>
                  </div>
                ) : (
                  <div className="divide-y border-t text-sm">
                    {connections.map((conn) => (
                      <div
                        key={conn.id}
                        className="flex flex-col gap-3 p-4 hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="mt-0.5 rounded-md border bg-muted/50 p-2">
                            <ConnectorIcon
                              type={conn.typ}
                              className="size-4"
                              fallback={<Network className="size-4 text-foreground" />}
                            />
                          </div>
                          <div className="min-w-0 flex flex-col gap-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-mono text-sm font-medium text-foreground">
                                {conn.id}
                              </span>
                              <Badge variant="outline" className="font-mono text-[11px] uppercase gap-1">
                                <ConnectorIcon type={conn.typ} className="size-3" />
                                {conn.typ}
                              </Badge>
                              {conn.status && (
                                <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                  <span
                                    className={`size-2 rounded-full ${
                                      conn.status === 'connected'
                                        ? 'bg-emerald-500'
                                        : conn.status === 'failed'
                                        ? 'bg-rose-500'
                                        : 'bg-amber-500'
                                    }`}
                                  />
                                  {conn.status}
                                </span>
                              )}
                              {conn.refCount !== undefined && (
                                <span className="text-xs text-muted-foreground">
                                  {t('page.refCount', { count: conn.refCount })}
                                </span>
                              )}
                            </div>
                            {conn.err && (
                              <p className="flex items-center gap-1.5 text-xs text-destructive">
                                <AlertTriangle className="size-3.5 shrink-0" />
                                {conn.err}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => void handleTestConnection(conn)}
                            disabled={testingConnId === conn.id}
                          >
                            <Play className={`size-3.5 ${testingConnId === conn.id ? 'animate-spin' : ''}`} />{t('page.test')}</Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-xs"
                            onClick={() => void handleOpenEditConn(conn)}
                          >
                            <Edit2 className="size-3.5" />{t('common.edit')}</Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                            onClick={() => setDeleteConn(conn)}
                          >
                            <Trash2 className="size-3.5" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* TAB 2 & 3: ConfKeys (Sources & Sinks) */}
          {(activeTab === 'sources' || activeTab === 'sinks') && (
            <TabsContent value={activeTab} className="mt-6 flex flex-col gap-4">
              {/* Search & Filter Bar */}
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-1 items-center gap-2 max-w-md">
                  <div className="relative flex-1">
                    <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
                    <Input
                      placeholder={t('page.searchConfigPlaceholder', { what: t(activeTab === 'sources' ? 'page.whatSourceConfig' : 'page.whatSinkTemplate') })}
                      value={confKeySearch}
                      onChange={(e) => setConfKeySearch(e.target.value)}
                      className="pl-9 text-sm"
                    />
                  </div>
                  {availableConfKeyTypes.length > 0 && (
                    <select
                      value={confKeyTypeFilter}
                      onChange={(e) => setConfKeyTypeFilter(e.target.value)}
                      aria-label={t('page.filterByConnectorType')}
                      className="h-9 rounded-md border border-input bg-background px-3 text-xs shadow-beautiful-sm focus:outline-none focus:ring-1 focus:ring-ring"
                    >
                      <option value="all">{t('page.allConnectors')}</option>
                      {availableConfKeyTypes.map((t) => (
                        <option key={t} value={t}>
                          {t}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-base font-medium">
                    {activeTab === 'sources' ? t('admin.sourceConfigKeys') : t('admin.sinkDeliveryTemplates')}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {activeTab === 'sources'
                      ? t('admin.sourceConfigKeysHint')
                      : t('admin.sinkTemplatesHint')}
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  {filteredConfKeys.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-12 text-center">
                      <Sliders className="size-10 text-muted-foreground/40 mb-3" />
                      <p className="text-sm font-medium text-foreground">
                        {confKeySearch || confKeyTypeFilter !== 'all'
                          ? t('admin.noConfigurationsMatch')
                          : t('page.noConfigFound', { what: t(activeTab === 'sources' ? 'page.whatSourceConfigKeys' : 'page.whatSinkTemplates') })}
                      </p>
                      <p className="text-xs text-muted-foreground mt-1 max-w-sm">
                        {activeTab === 'sources'
                          ? t('admin.addSourceConfKeyHint')
                          : t('admin.addSinkTemplateHint')}
                      </p>
                      <Button
                        size="sm"
                        onClick={() =>
                          handleOpenAddConfKey(activeTab === 'sources' ? 'sources' : 'sinks')
                        }
                        className="mt-4 gap-1.5"
                      >
                        <Plus className="size-3.5" />{t('page.createConfiguration')}</Button>
                    </div>
                  ) : (
                    <div className="divide-y border-t text-sm">
                      {filteredConfKeys.map((item) => (
                        <div
                          key={item.id}
                          className="flex flex-col gap-3 p-4 hover:bg-muted/30 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="rounded-md border bg-muted/50 p-2">
                              <ConnectorIcon
                                type={item.type}
                                className="size-4"
                                fallback={
                                  item.category === 'sources' ? (
                                    <Sliders className="size-4 text-foreground" />
                                  ) : (
                                    <Send className="size-4 text-foreground" />
                                  )
                                }
                              />
                            </div>
                            <div className="flex flex-col gap-0.5 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-medium text-foreground">
                                  {item.name}
                                </span>
                                <Badge variant="secondary" className="font-mono text-[11px] uppercase">
                                  {item.type}
                                </Badge>
                              </div>
                              <p className="text-xs text-muted-foreground">{t('page.connectorLabel')}<span className="font-medium text-foreground">{item.type}</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0 self-end sm:self-center">
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 gap-1.5 text-xs"
                              onClick={() => handleOpenEditConfKey(item)}
                            >
                              <Edit2 className="size-3.5" />{t('page.configure')}</Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="h-8 text-xs text-destructive hover:bg-destructive/10 hover:text-destructive"
                              aria-label={`Delete ${item.name}`}
                              onClick={() => setDeleteConfKey(item)}
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          )}

        </Tabs>
      </div>

      {/* Shared Connection Modal */}
      <ConnectionModal
        open={connModalOpen}
        onOpenChange={setConnModalOpen}
        editingConnection={editingConn}
        onSaved={() => void loadData()}
      />

      {/* ConfKey Modal for Sources & Sinks */}
      <ConfKeyModal
        open={confKeyModalOpen}
        onOpenChange={setConfKeyModalOpen}
        category={confKeyModalCategory}
        initialType={confKeyModalType}
        initialName={confKeyModalName}
        isEdit={confKeyModalIsEdit}
        onSaved={() => void loadData()}
      />

      {/* Connector catalog sheet */}
      <Sheet open={catalogOpen} onOpenChange={setCatalogOpen}>
        <SheetContent
          side="right"
          className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-xl"
          data-testid="connector-catalog-sheet"
        >
          <SheetHeader>
            <SheetTitle>
              {catalogTab === 'sources'
                ? t('page.tabSourceConnectors')
                : t('page.tabSinkConnectors')}
            </SheetTitle>
            <SheetDescription>{t('page.browseConnectorsHint')}</SheetDescription>
          </SheetHeader>
          <div className="relative">
            <Search className="absolute left-2.5 top-2.5 size-4 text-muted-foreground" />
            <Input
              placeholder={
                catalogTab === 'sources'
                  ? t('page.searchSourceConnectors')
                  : t('page.searchSinkConnectors')
              }
              value={catalogSearch}
              onChange={(e) => setCatalogSearch(e.target.value)}
              className="pl-9 text-sm"
            />
          </div>
          <div className="grid gap-3">{renderConnectorCards(catalogTab)}</div>
        </SheetContent>
      </Sheet>

      {/* Delete Shared Connection Dialog */}
      <ConfirmDialog
        open={Boolean(deleteConn)}
        onOpenChange={(open) => !open && setDeleteConn(null)}
        title={t('page.deleteSharedConnection')}
        description={t('page.deleteSharedConnectionDescription', { id: deleteConn?.id ?? '' })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={handleDeleteConn}
      />

      {/* Delete ConfKey Dialog */}
      <ConfirmDialog
        open={Boolean(deleteConfKey)}
        onOpenChange={(open) => !open && setDeleteConfKey(null)}
        title={t('page.deleteConfigTitle', { what: t(deleteConfKey?.category === 'sources' ? 'page.whatConfigurationKey' : 'page.whatSinkTemplate') })}
        description={t('page.deleteConfigDescription', { name: deleteConfKey?.name ?? '', type: deleteConfKey?.type ?? '' })}
        confirmLabel={t('common.delete')}
        variant="danger"
        onConfirm={handleDeleteConfKey}
      />
    </AppLayout>
  );
}
