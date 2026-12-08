"use client";

import * as React from "react";
import { useServerStore } from "@/stores/server-store";
import { ekuiperClient } from "@/lib/ekuiper/client";
import { AppLayout } from "@/components/layout";
import { useI18n } from '@/lib/i18n';
import { DataTable } from "@/components/common/data-table";
import { EmptyState, ErrorState, ConfirmDialog } from "@/components/common";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { type ColumnDef } from "@tanstack/react-table";
import {
    Plus,
    MoreHorizontal,
    Eye,
    Trash2,
    Code2,
    Network,
    ArrowUpDown,
    FileCode,
    BookOpen,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ExternalFunction } from "@/lib/ekuiper/types";

// Helper type for JSUDF list items
interface JSUDFListItem {
    id: string;
}

interface LocalizedText {
    en_US?: string;
    zh_CN?: string;
}

interface BuiltinFunctionMeta {
    name: string;
    example?: string;
    aggregate?: boolean;
    hint?: LocalizedText | string;
    return?: { type?: string; hint?: LocalizedText | string };
}

interface BuiltinMetadataDocument {
    about?: Record<string, unknown>;
    functions?: BuiltinFunctionMeta[];
}

export default function FunctionsPage() {
  const { t, locale } = useI18n();
    const router = useRouter();
    const { servers, activeServerId } = useServerStore();
    const activeServer = servers.find((s) => s.id === activeServerId);

    const [activeTab, setActiveTab] = React.useState("javascript");
    const [jsUdfs, setJsUdfs] = React.useState<JSUDFListItem[]>([]);
    const [externalFuncs, setExternalFuncs] = React.useState<ExternalFunction[]>([]);
    const [builtinFuncs, setBuiltinFuncs] = React.useState<BuiltinFunctionMeta[]>([]);
    const [loading, setLoading] = React.useState(true);
    const [error, setError] = React.useState<string | null>(null);
    const [deleteId, setDeleteId] = React.useState<string | null>(null);

    const fetchData = React.useCallback(async () => {
        if (!activeServer) return;

        setLoading(true);
        setError(null);
        try {
            if (activeTab === "javascript") {
                const data = await ekuiperClient.listJSUDFs();
                // Handle if API returns null/undefined
                const list = Array.isArray(data) ? data.map(id => ({ id })) : [];
                setJsUdfs(list);
            } else if (activeTab === "services") {
                const data = await ekuiperClient.listExternalFunctions();
                setExternalFuncs(data || []);
            } else if (activeTab === "reference") {
                const data = await ekuiperClient.listBuiltinFunctions();
                const documents: BuiltinMetadataDocument[] = Array.isArray(data) ? data : [];
                setBuiltinFuncs(
                    documents.flatMap((document) =>
                        Array.isArray(document.functions) ? document.functions : [],
                    ),
                );
            }
        } catch (err) {
            setError(err instanceof Error ? err.message : t('extension.failedFetchFunctions'));
        } finally {
            setLoading(false);
        }
    }, [activeServer, activeTab]);

    React.useEffect(() => {
        fetchData();
    }, [fetchData]);

    React.useEffect(() => {
        if (typeof window !== 'undefined' && window.location.hash === '#services') {
            setActiveTab('services');
        }
    }, []);

    const handleDeleteJSUDF = async () => {
        if (!deleteId || !activeServer) return;

        try {
            await ekuiperClient.deleteJSUDF(deleteId);
            toast.success(t('extension.functionDeleted', { name: deleteId }));
            setDeleteId(null);
            fetchData();
        } catch (err) {
            toast.error(t('extension.functionDeleteFailed', { error: err instanceof Error ? err.message : t('extension.unknownError') }));
        }
    };

    const jsColumns: ColumnDef<JSUDFListItem>[] = [
        {
            accessorKey: "id",
            header: ({ column }) => (
                <Button
                    variant="ghost"
                    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                >{t('extension.functionId')}<ArrowUpDown className="ml-2 size-4" />
                </Button>
            ),
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <Code2 className="size-4 text-yellow-500" />
                    <span className="font-medium font-mono">{row.getValue("id")}</span>
                </div>
            ),
        },
        {
            id: "actions",
            header: t('extension.actionsColumn'),
            cell: ({ row }) => {
                return (
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Actions for ${row.original.id}`}>
                                <MoreHorizontal className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuGroup>
                                <DropdownMenuItem
                                    onClick={() => router.push(`/functions/javascript/${encodeURIComponent(row.original.id)}`)}
                                >
                                    <FileCode className="mr-2 size-4" />{t('common.edit')}</DropdownMenuItem>
                                <DropdownMenuItem
                                    className="text-destructive"
                                    onClick={() => setDeleteId(row.original.id)}
                                >
                                    <Trash2 className="mr-2 size-4" />{t('extension.delete')}</DropdownMenuItem>
                            </DropdownMenuGroup>
                        </DropdownMenuContent>
                    </DropdownMenu>
                );
            },
        },
    ];

    const extColumns: ColumnDef<ExternalFunction>[] = [
        {
            accessorKey: "name",
            header: t('extension.functionNameColumn'),
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <Network className="size-4 text-blue-500" />
                    <span className="font-medium">{row.getValue("name")}</span>
                </div>
            ),
        },
        {
            accessorKey: "serviceName",
            header: t('extension.serviceColumn'),
            cell: ({ row }) => {
                const serviceName = row.original.serviceName;
                if (!serviceName) return <span className="text-muted-foreground">-</span>;
                return (
                    <Button
                        variant="link"
                        className="h-auto p-0 font-medium"
                        onClick={() => router.push(`/services/${encodeURIComponent(serviceName)}`)}
                    >
                        {serviceName}
                    </Button>
                );
            },
        },
        {
            accessorKey: "interfaceName",
            header: t('extension.interfaceColumn'),
        },
        {
            id: "actions",
            cell: ({ row }) => (
                <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => router.push(`/services/functions/${encodeURIComponent(row.original.name)}`)}
                    aria-label={`View ${row.original.name}`}
                >
                    <Eye className="size-4" />
                </Button>
            )
        }
    ];

    const localizedBuiltinText = (value: LocalizedText | string | undefined): string => {
        if (!value) return '';
        if (typeof value === 'string') return value;
        return (locale === 'zh-CN' ? value.zh_CN : value.en_US) ?? value.en_US ?? value.zh_CN ?? '';
    };

    const builtinColumns: ColumnDef<BuiltinFunctionMeta>[] = [
        {
            accessorKey: "name",
            size: 180,
            meta: { label: t('extension.functionColumn') },
            header: ({ column }) => (
                <Button
                    variant="ghost"
                    onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
                >{t('extension.functionColumn')}<ArrowUpDown className="ml-2 size-4" />
                </Button>
            ),
            cell: ({ row }) => (
                <div className="flex items-center gap-2">
                    <Code2 className="size-4 text-purple-500" />
                    <span className="font-medium font-mono">{row.getValue("name")}</span>
                </div>
            ),
        },
        {
            id: "kind",
            size: 110,
            header: t('extension.typeColumn'),
            cell: ({ row }) => (
                <Badge variant={row.original.aggregate ? 'default' : 'secondary'}>
                    {row.original.aggregate ? t('extension.aggregateFunction') : t('extension.scalarFunction')}
                </Badge>
            ),
        },
        {
            accessorKey: "example",
            size: 320,
            header: t('extension.usageExample'),
            cell: ({ row }) => (
                <code className="inline-block max-w-full truncate rounded bg-muted px-1.5 py-0.5 font-mono text-xs">
                    {row.original.example || row.original.name}
                </code>
            ),
        },
        {
            id: "description",
            size: 240,
            header: t('common.description'),
            cell: ({ row }) => (
                <span className="block whitespace-normal break-words text-sm text-muted-foreground">
                    {localizedBuiltinText(row.original.hint) || '-'}
                </span>
            ),
        },
    ];

    if (!activeServer) {
        return (
            <AppLayout title={t('nav.functions')}>
                <EmptyState
                    title={t('extension.noServerConnected')}
                    description={t('extension.connectToManageFunctions')}
                />
            </AppLayout>
        );
    }

    return (
        <AppLayout title={t('nav.functions')}>
            <div className="flex flex-col gap-4">
                <div className="flex items-center justify-between">
                    <div>
                        <h2 className="text-2xl font-bold tracking-tight">{t('extension.functions')}</h2>
                        <p className="text-muted-foreground">{t('extension.functionsHint')}</p>
                    </div>
                    {activeTab === "javascript" && (
                        <Button onClick={() => router.push("/functions/javascript/new")}>
                            <Plus className="mr-2 size-4" />{t('extension.createFunction')}</Button>
                    )}
                    {activeTab === "services" && (
                        <Button onClick={() => router.push("/services/new")}>
                            <Plus className="mr-2 size-4" />{t('extension.createService')}</Button>
                    )}
                </div>

                <Tabs value={activeTab} onValueChange={setActiveTab}>
                    <TabsList>
                        <TabsTrigger value="javascript">
                            <Code2 className="mr-2 size-4" />{t('extension.javascriptUdFs')}</TabsTrigger>
                        <TabsTrigger value="services">
                            <Network className="mr-2 size-4" />{t('extension.serviceFunctions')}</TabsTrigger>
                        <TabsTrigger value="reference">
                            <BookOpen className="mr-2 size-4" />{t('extension.builtinReference')}</TabsTrigger>
                    </TabsList>

                    <TabsContent value="javascript">
                        {error ? (
                            <ErrorState title={t('common.error')} description={error} onRetry={fetchData} />
                        ) : (
                            <DataTable
                                columns={jsColumns}
                                data={jsUdfs}
                                searchKey="id"
                                searchPlaceholder={t('extension.searchUdFs')}
                                loading={loading}
                                emptyMessage={t('extension.noJsUdFs')}
                            />
                        )}
                    </TabsContent>

                    <TabsContent value="services">
                        {error ? (
                            <ErrorState title={t('common.error')} description={error} onRetry={fetchData} />
                        ) : (
                            <DataTable
                                columns={extColumns}
                                data={externalFuncs}
                                searchKey="name"
                                searchPlaceholder={t('extension.searchServiceFunctions')}
                                loading={loading}
                                emptyMessage={t('extension.noExternalFunctions')}
                                emptyDescription={t('extension.externalFunctionsHint')}
                            />
                        )}
                    </TabsContent>

                    <TabsContent value="reference">
                        {error ? (
                            <ErrorState title={t('common.error')} description={error} onRetry={fetchData} />
                        ) : (
                            <DataTable
                                columns={builtinColumns}
                                data={builtinFuncs}
                                searchKey="name"
                                searchPlaceholder={t('extension.searchBuiltinFunctions')}
                                loading={loading}
                                emptyMessage={t('extension.noBuiltinFunctions')}
                                emptyDescription={t('extension.builtinReferenceFailed')}
                                fixedLayout
                                maxHeight="calc(100vh - 26rem)"
                            />
                        )}
                    </TabsContent>
                </Tabs>

                <ConfirmDialog
                    open={!!deleteId}
                    onOpenChange={(open) => !open && setDeleteId(null)}
                    title={t('extension.deleteFunction')}
                    description={t('extension.deleteFunctionDescription', { name: deleteId ?? '' })}
                    onConfirm={handleDeleteJSUDF}
                    variant="danger"
                />
            </div>
        </AppLayout>
    );
}
