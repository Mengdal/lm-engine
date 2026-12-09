/** Flow Studio 节点目录中文文案，键与 en-US/flowNode.ts 一一对应。 */
import type en from '../en-US/flowNode';

const flowNode: Record<keyof typeof en, string> = {
  // 节点面板分类
  category_source: '数据源',
  category_transform: '转换',
  category_streaming: '流处理',
  category_routing: '路由',
  category_sink: '输出',

  // 节点名称
  stream_source_name: '流数据源',
  table_source_name: '表数据源',
  memory_source_name: '内存源',
  memory_sink_name: '内存输出',
  mqtt_source_name: 'MQTT 源',
  mqtt_sink_name: 'MQTT 输出',
  join_name: '连接',
  aggregate_name: '聚合',
  group_by_name: '分组',
  window_name: '窗口',
  func_name: '函数',
  filter_name: '过滤',
  pick_name: '字段选择',
  switch_name: '分支',
  sort_name: '排序',
  rest_sink_name: 'REST 输出',
  log_sink_name: '日志输出',

  // 节点描述
  stream_source_description: '从已配置的流读取事件。',
  table_source_description: '从已配置的表读取数据行。',
  memory_source_description: '从内存主题读取事件。',
  memory_sink_description: '将结果发布到内存主题。',
  mqtt_source_description: '通过共享连接订阅 MQTT 主题。',
  mqtt_sink_description: '通过共享连接将结果发布到 MQTT 主题。',
  join_description: '按配置把一个窗口流与可选查询表关联。',
  aggregate_description: '对窗口集合计算聚合值。',
  group_by_description: '聚合前按分组键对窗口事件分组。',
  window_description: '将事件按固定滚动窗口分组。',
  func_description: '用函数表达式计算输出字段。',
  filter_description: '仅保留满足表达式的事件。',
  pick_description: '从每个事件中选择输出字段。',
  switch_description: '将事件路由到两个分支之一或默认输出。',
  sort_description: '按排序表达式对事件排序。',
  rest_sink_description: '将结果发送到 HTTP 端点。',
  log_sink_description: '将结果行写入日志。',

  // 通用属性标签
  prop_stream_label: '流',
  prop_connector_label: '连接器',
  prop_table_label: '表',
  prop_topic_label: '主题',
  prop_confKey_label: '连接名称',
  prop_qos_label: 'QoS',
  prop_protocolVersion_label: '协议版本',
  prop_insecureSkipVerify_label: '跳过 TLS 校验',
  prop_connectionSelector_label: '旧版共享连接（已弃用）',
  prop_server_label: 'Broker 地址',
  prop_retained_label: '保留消息',
  prop_from_label: '来源流',
  prop_joinName_label: '连接表',
  prop_condition_label: '条件',
  prop_fields_label: '字段',
  prop_keys_label: '分组键',
  prop_orderBy_label: '排序表达式',
  prop_expression_label: '表达式',
  prop_length_label: '长度',
  prop_timeUnit_label: '时间单位',
  prop_url_label: 'URL',
  prop_method_label: '请求方法',
  prop_bodyType_label: '请求体类型',
  prop_headers_label: '请求头',
  prop_omitIfEmpty_label: '跳过空结果',
  prop_cases_label: '分支条件',

  // 与通用标签不同的节点专属标签
  aggregate_prop_fields_label: '聚合函数',
  func_prop_expression_label: '函数调用',

  // 通用属性说明
  prop_omitIfEmpty_description:
    '触发时若没有产生任何数据行则不发送。适用于窗口流程：空闲设备否则每个窗口都会发出一个空批次。',

  // 按节点类型区分的属性说明
  stream_source_prop_stream_description:
    '现有流的名称。从所选节点实时加载；编译为图源节点的 `sourceName` 属性。',
  stream_source_prop_connector_description:
    '流的源连接器类型（例如 memory 或 mqtt）。必须与流定义一致；原样写入图节点的 `nodeType`，这里不做猜测。从所选节点实时加载。',
  table_source_prop_table_description:
    '现有表的名称。从所选节点实时加载；编译为图源节点的 `sourceName` 属性。',
  table_source_prop_connector_description:
    '表的源连接器类型（例如 memory 或 redis）。必须与表定义一致；原样写入图节点的 `nodeType`，这里不做猜测。从所选节点实时加载。',
  memory_source_prop_topic_description:
    '要订阅的内存主题。编译为图源节点的 `datasource` 属性。',
  memory_sink_prop_topic_description:
    '要发布到的内存主题。编译为内存输出的 `topic` 属性。',
  mqtt_source_prop_topic_description:
    '要订阅的 MQTT 主题。后续再映射到 MQTT 源。',
  mqtt_source_prop_confKey_description:
    '保存 broker 的 MQTT 源连接名称。从所选节点实时加载。源按连接名称绑定，而不是 broker URL。',
  mqtt_source_prop_qos_description:
    '订阅 QoS 级别。仅在设置时输出；否则使用所引用连接的默认值。',
  mqtt_source_prop_protocolVersion_description:
    '此源的 MQTT 协议版本。仅在设置时输出；否则使用所引用连接的默认值（3.1）。',
  mqtt_source_prop_insecureSkipVerify_description:
    'TLS 连接时跳过 broker 证书校验。仅在开启时输出；默认校验证书。',
  mqtt_source_prop_connectionSelector_description:
    '连接名称的已弃用别名：编译器仍会映射为 confKey，以保证已有流程继续编译。新流程请使用连接名称。Broker 凭据保留在该连接中。',
  mqtt_sink_prop_topic_description:
    '要发布到的 MQTT 主题。后续再映射到 MQTT 输出。',
  mqtt_sink_prop_server_description:
    '输出的 MQTT broker 地址（例如 tcp://broker-host:1883）。输出按 broker URL 绑定，而不是连接名称。',
  mqtt_sink_prop_qos_description:
    '投递 QoS 级别。仅在设置时输出；否则使用默认值。',
  mqtt_sink_prop_retained_description:
    '要求 broker 保留主题上的最后一条消息。仅在开启时输出；默认为 false。',
  mqtt_sink_prop_protocolVersion_description:
    '此输出的 MQTT 协议版本。仅在设置时输出；否则使用默认值（3.1）。',
  mqtt_sink_prop_insecureSkipVerify_description:
    '接受 TLS 连接的任意 broker 证书。仅在开启时输出；默认校验证书。',
  mqtt_sink_prop_connectionSelector_description:
    'Broker 地址的已弃用别名：编译器仍会映射为 server，以保证已有流程继续编译。新流程请使用 Broker 地址。Broker 凭据保留在该连接中。',
  join_prop_from_description:
    'join `from` 属性的左侧流标识。提供所选节点的实时流名称；按不透明文本存储并由编译器原样复制，这里不解析。',
  join_prop_joinName_description:
    'join `joins[0].name` 属性的右侧关系标识。提供所选节点的实时表名称；按不透明文本存储并由编译器原样复制，这里不解析。',
  join_prop_condition_description:
    'join `joins[0].on` 属性的连接谓词。按不透明文本存储，这里不解析。',
  aggregate_prop_fields_description:
    '每个窗口组计算一次聚合函数调用，例如 avg(temperature) AS avg_t。这里只接受单个函数调用，不接受列表。',
  group_by_prop_keys_description:
    '划分每个窗口的分组键表达式。按不透明文本存储；后续再映射到 agg 维度。',
  window_prop_length_description:
    '滚动窗口长度，单位为 timeUnit。按编辑器语义存储；后续再映射到 window 算子。',
  window_prop_timeUnit_description:
    '滚动窗口长度的时间单位。时间字面量：DD（天）、HH（小时）、MI（分钟）、SS（秒）、MS（毫秒）。已保存的值会由检查器保留并由编译器原样复制，因此已有流程可继续编译。',
  func_prop_expression_description:
    '每个事件求值一次的函数调用，例如 round(temperature) 或 upper(device)。这里只接受单个函数调用，不接受算术表达式或列表。按不透明文本存储，绝不在管理器中执行。',
  filter_prop_expression_description:
    '每个事件求值的过滤表达式。按不透明文本存储；后续再映射到 filter 算子。',
  pick_prop_fields_description:
    '列出输出字段的投影表达式。按不透明文本存储；后续再映射到 project 算子。',
  switch_prop_cases_description:
    '按输出顺序为 branch-1 和 branch-2 配置的分支条件。按不透明文本存储；默认输出不需要条件。后续再映射，并且必须通过稳定的端口 ID 保留分支身份。',
  sort_prop_orderBy_description:
    '每个事件求值的排序键表达式。按不透明文本存储；后续再映射到 order 算子。',
  rest_sink_prop_url_description:
    '接收结果的 HTTP 端点 URL。后续再映射到 REST 输出。',
  rest_sink_prop_method_description: '输出请求使用的 HTTP 方法。',
  rest_sink_prop_bodyType_description: '请求体使用的编码。',
  rest_sink_prop_headers_description: '每次请求附加的 HTTP 头。',

  // 画布端口标签
  port_stream: '流',
  port_collection: '集合',
  port_table: '表',
  port_lookup_table: '查询表',
  port_branch_1: '分支 1',
  port_branch_2: '分支 2',
  port_default: '默认',
};

export default flowNode;
