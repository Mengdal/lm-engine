/**
 * Flow Studio node catalog: palette names/descriptions, property labels and
 * help text, and canvas port labels. English values mirror the built-in node
 * definitions verbatim so a missing translation never changes the English UI.
 */
export default {
  // Palette categories
  category_source: 'Sources',
  category_transform: 'Transforms',
  category_streaming: 'Streaming',
  category_routing: 'Routing',
  category_sink: 'Sinks',

  // Node names
  stream_source_name: 'Stream Source',
  table_source_name: 'Table Source',
  memory_source_name: 'Memory Source',
  memory_sink_name: 'Memory Sink',
  mqtt_source_name: 'MQTT Source',
  mqtt_sink_name: 'MQTT Sink',
  join_name: 'Join',
  aggregate_name: 'Aggregate',
  group_by_name: 'Group By',
  window_name: 'Window',
  func_name: 'Function',
  filter_name: 'Filter',
  pick_name: 'Pick',
  switch_name: 'Switch',
  sort_name: 'Sort',
  rest_sink_name: 'REST Sink',
  log_sink_name: 'Log Sink',

  // Node descriptions
  stream_source_description: 'Read events from an existing configured stream.',
  table_source_description: 'Read rows from an existing configured table.',
  memory_source_description: 'Read events from an in-memory topic.',
  memory_sink_description: 'Publish results to an in-memory topic.',
  mqtt_source_description: 'Subscribe to an MQTT topic via a shared connection.',
  mqtt_sink_description: 'Publish results to an MQTT topic via a shared connection.',
  join_description: 'Combine a windowed stream with an optional lookup table, identified by config.',
  aggregate_description: 'Compute aggregate values over windowed collections.',
  group_by_description: 'Group windowed events by key before aggregation.',
  window_description: 'Group events into fixed tumbling windows.',
  func_description: 'Compute output fields with a function expression.',
  filter_description: 'Keep only events matching an expression.',
  pick_description: 'Select output fields from each event.',
  switch_description: 'Route events to one of two branches or a default output.',
  sort_description: 'Sort events by an order expression.',
  rest_sink_description: 'Send results to an HTTP endpoint.',
  log_sink_description: 'Write result rows to the log.',

  // Shared property labels
  prop_stream_label: 'Stream',
  prop_connector_label: 'Connector',
  prop_table_label: 'Table',
  prop_topic_label: 'Topic',
  prop_confKey_label: 'Connection name',
  prop_qos_label: 'QoS',
  prop_protocolVersion_label: 'Protocol version',
  prop_insecureSkipVerify_label: 'Skip TLS verification',
  prop_connectionSelector_label: 'Legacy shared connection (deprecated)',
  prop_server_label: 'Broker URL',
  prop_retained_label: 'Retain message',
  prop_from_label: 'From stream',
  prop_joinName_label: 'Join table',
  prop_condition_label: 'Condition',
  prop_fields_label: 'Fields',
  prop_keys_label: 'Keys',
  prop_orderBy_label: 'Order By',
  prop_expression_label: 'Expression',
  prop_length_label: 'Length',
  prop_timeUnit_label: 'Time unit',
  prop_url_label: 'URL',
  prop_method_label: 'Method',
  prop_bodyType_label: 'Body type',
  prop_headers_label: 'Headers',
  prop_omitIfEmpty_label: 'Skip empty results',
  prop_cases_label: 'Cases',

  // Labels that differ from the shared wording
  aggregate_prop_fields_label: 'Aggregate function',
  func_prop_expression_label: 'Function call',

  // Shared property help
  prop_omitIfEmpty_description:
    'Do not send anything when a trigger produces no rows. Useful for windowed flows: an idle machine otherwise emits an empty batch every window.',

  // Property help, keyed by node type
  stream_source_prop_stream_description:
    'Name of an existing stream. Loaded live from the selected node; compiles to the graph source `sourceName` prop.',
  stream_source_prop_connector_description:
    'Source connector TYPE of the stream (for example memory or mqtt). Must match the stream definition; copied verbatim into the graph `nodeType` and never guessed here. Loaded live from the selected node.',
  table_source_prop_table_description:
    'Name of an existing table. Loaded live from the selected node; compiles to the graph source `sourceName` prop.',
  table_source_prop_connector_description:
    'Source connector TYPE of the table (for example memory or redis). Must match the table definition; copied verbatim into the graph `nodeType` and never guessed here. Loaded live from the selected node.',
  memory_source_prop_topic_description:
    'In-memory topic to subscribe to. Compiles to the graph source `datasource` prop.',
  memory_sink_prop_topic_description:
    'In-memory topic to publish to. Compiles to the memory sink `topic` prop.',
  mqtt_source_prop_topic_description:
    'MQTT topic to subscribe to. Compiler mapping to the MQTT source lands later.',
  mqtt_source_prop_confKey_description:
    'Name of the MQTT source connection holding the broker. Loaded live from the selected node. A source binds by connection NAME, not by broker URL.',
  mqtt_source_prop_qos_description:
    'Subscription QoS level. Emitted only when set; otherwise the referenced connection default applies.',
  mqtt_source_prop_protocolVersion_description:
    'MQTT protocol version for this source. Emitted only when set; otherwise the referenced connection default (3.1) applies.',
  mqtt_source_prop_insecureSkipVerify_description:
    'Skip broker certificate verification for TLS connections. Emitted only when turned on; certificates are verified by default.',
  mqtt_source_prop_connectionSelector_description:
    'Deprecated alias for Connection name: the compiler still maps it to confKey so existing flows keep compiling. Use Connection name for new flows. Broker credentials stay inside that connection.',
  mqtt_sink_prop_topic_description:
    'MQTT topic to publish to. Compiler mapping to the MQTT sink lands later.',
  mqtt_sink_prop_server_description:
    'MQTT broker address for the sink (for example tcp://broker-host:1883). A sink binds by broker URL, not by connection name.',
  mqtt_sink_prop_qos_description:
    'Delivery QoS level. Emitted only when set; otherwise the default applies.',
  mqtt_sink_prop_retained_description:
    'Ask the broker to retain the last message on the topic. Emitted only when turned on; defaults to false.',
  mqtt_sink_prop_protocolVersion_description:
    'MQTT protocol version for this sink. Emitted only when set; otherwise the default (3.1) applies.',
  mqtt_sink_prop_insecureSkipVerify_description:
    'Accept any broker certificate for TLS connections. Emitted only when turned on; certificates are verified by default.',
  mqtt_sink_prop_connectionSelector_description:
    'Deprecated alias for Broker URL: the compiler still maps it to server so existing flows keep compiling. Use Broker URL for new flows. Broker credentials stay inside that connection.',
  join_prop_from_description:
    'Left stream identity for the join `from` prop. Offers the live stream names from the selected node; stored as opaque text and copied verbatim by the compiler, never parsed here.',
  join_prop_joinName_description:
    'Right relation identity for the join `joins[0].name` prop. Offers the live table names from the selected node; stored as opaque text and copied verbatim by the compiler, never parsed here.',
  join_prop_condition_description:
    'Join predicate for the join `joins[0].on` prop. Stored as opaque text and never parsed here.',
  aggregate_prop_fields_description:
    'One aggregate function call evaluated per windowed group, for example avg(temperature) AS avg_t. Only a single function call is accepted here, not a list.',
  group_by_prop_keys_description:
    'Group-by key expressions partitioning each window. Stored as opaque text; compiler mapping to the agg dimensions lands later.',
  window_prop_length_description:
    'Tumbling window length in timeUnit units. Stored as editor semantics; compiler mapping to the window operator lands later.',
  window_prop_timeUnit_description:
    'Time unit for the tumbling window length. Time literals: DD (days), HH (hours), MI (minutes), SS (seconds), MS (milliseconds). Previously saved values are preserved by the inspector and copied verbatim by the compiler, so existing flows keep compiling.',
  func_prop_expression_description:
    'One function call evaluated per event, for example round(temperature) or upper(device). Only a single function call is accepted here, not arithmetic or a list. Stored as opaque text and never executed in Manager.',
  filter_prop_expression_description:
    'Filter expression evaluated per event. Stored as opaque text; compiler mapping to the filter operator lands later.',
  pick_prop_fields_description:
    'Projection expression listing the output fields. Stored as opaque text; compiler mapping to the project operator lands later.',
  switch_prop_cases_description:
    'Branch conditions for branch-1 and branch-2 in output order. Stored as opaque text; the default output needs no condition. Compiler mapping lands later and must preserve branch identity via stable port IDs.',
  sort_prop_orderBy_description:
    'Sort key expression evaluated per event. Stored as opaque text; compiler mapping to the order operator lands later.',
  rest_sink_prop_url_description:
    'HTTP endpoint URL to send results to. Compiler mapping to the REST sink lands later.',
  rest_sink_prop_method_description: 'HTTP method used for sink requests.',
  rest_sink_prop_bodyType_description: 'Encoding used for the request body.',
  rest_sink_prop_headers_description: 'Extra HTTP headers sent with each request.',

  // Canvas port labels
  port_stream: 'Stream',
  port_collection: 'Collection',
  port_table: 'Table',
  port_lookup_table: 'Lookup table',
  port_branch_1: 'Branch 1',
  port_branch_2: 'Branch 2',
  port_default: 'Default',
};
