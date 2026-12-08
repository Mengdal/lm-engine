/**
 * Industrial Edge Protocol Driver Registry
 *
 * Mirrors the protocols supported by the in-house collection gateway
 * (IoServer / SoftwareGateway), based on the published gateway protocol list.
 * Entries are grouped by the same families used by the product documentation.
 */

export type IndustrialDriverCategory =
  | 'Modbus'
  | 'Metering & Instruments'
  | 'PLC & Automation'
  | 'OPC'
  | 'Power & Energy'
  | 'CNC & Injection Molding'
  | 'Building Automation'
  | 'Solar, UPS & Fire Safety'
  | 'Water & Environment'
  | 'Databases & IT'
  | 'Platform Integrations';

export interface IndustrialDriver {
  id: string;
  name: string;
  category: IndustrialDriverCategory;
  port: number | null;
}

const d = (
  id: string,
  name: string,
  category: IndustrialDriverCategory,
  port: number | null = null,
): IndustrialDriver => ({ id, name, category, port });

export const INDUSTRIAL_DRIVERS: IndustrialDriver[] = [
  // Modbus
  d('modbus', 'Modbus', 'Modbus'),
  d('modbus-rtu', 'Modbus RTU', 'Modbus'),
  d('modbus-ascii', 'Modbus ASCII', 'Modbus'),
  d('modbus-rtu-broadcast', 'Modbus RTU Broadcast', 'Modbus'),
  d('modbus-rtu-monitor', 'Modbus RTU 监听', 'Modbus'),
  d('modbus-rtu-server', 'Modbus RTU 服务', 'Modbus'),
  d('modbus-tcp', 'Modbus TCP', 'Modbus', 502),
  d('modbus-rtu-over-tcp', 'Modbus RTU over TCP', 'Modbus', 502),
  d('modbus-loramesh', 'Modbus LoRaMESH', 'Modbus'),
  d('modbus-rtu-master', 'Modbus RTU 主站服务', 'Modbus'),

  // Metering & instruments
  d('dlt645-1997', 'DL/T 645-1997', 'Metering & Instruments'),
  d('dlt645-2007', 'DL/T 645-2007', 'Metering & Instruments'),
  d('dlt645-98', 'DL/T 645.98', 'Metering & Instruments'),
  d('dlt645-monitor', 'DL/T 645 监听', 'Metering & Instruments'),
  d('dlt645-over-tcp', 'DL/T 645 over TCP', 'Metering & Instruments'),
  d('jiexian-digital', '捷先数码', 'Metering & Instruments'),
  d('djy-iib', 'DJY-IIB 组网协议', 'Metering & Instruments'),
  d('kel-dlt645', 'KEL DL/T 645-2007 通信规约', 'Metering & Instruments'),
  d('weisheng-meter-4g', '威盛电表 4G 模块 645 协议', 'Metering & Instruments'),
  d('cj188', 'CJ/T 188', 'Metering & Instruments'),
  d('cj188-over-tcp', 'CJ/T 188 over TCP', 'Metering & Instruments'),
  d('guixiang-instrument', '贵祥仪表', 'Metering & Instruments'),
  d('mbus-energy-meter', 'MBus Energy Meter', 'Metering & Instruments'),
  d('mbus-en1434', 'MBus EN1434', 'Metering & Instruments'),
  d('ljs-zljs-flowmeter', 'LJS ZLJS 流量计', 'Metering & Instruments'),
  d('tianxin-flowmeter', '天信流量计', 'Metering & Instruments'),
  d('cangnan-flowmeter', '苍南流量计', 'Metering & Instruments'),
  d('jiangsu-runyi', '江苏润仪仪表', 'Metering & Instruments'),
  d('xsf-96', 'XSF-96 智能流量积算仪', 'Metering & Instruments'),
  d('zhongchen-flowmeter', '中辰流量计', 'Metering & Instruments'),
  d('scpi', 'SCPI', 'Metering & Instruments'),
  d('grain-multi-parameter', '多参数粮情测控终端通信协议', 'Metering & Instruments'),
  d('beibo-grain', '贝博粮情通信协议', 'Metering & Instruments'),
  d('yike-meter', '电表 仪科', 'Metering & Instruments'),
  d('hongshan', '红山', 'Metering & Instruments'),
  d('hangmei', '杭梅', 'Metering & Instruments'),
  d('yudian-aibus', '宇电 AIBUS', 'Metering & Instruments'),
  d('wanli-k1', '万力 K1 多用户智能电能表', 'Metering & Instruments'),
  d('ddy-standard', 'DDY 规约（宿舍多用户表）', 'Metering & Instruments'),
  d('ccmbus', 'CcmMbus 通讯', 'Metering & Instruments'),
  d('cjt133-ic-water', 'CJ/T 133-2012 IC 卡水表', 'Metering & Instruments'),
  d('cjt133-mbus-water', 'CJ/T 133-2012 M-Bus IC 卡水表', 'Metering & Instruments'),
  d('kd-water-meter', 'KD 远传水表', 'Metering & Instruments'),
  d('wp-controller', 'WP 系列控制仪通讯协议', 'Metering & Instruments'),
  d('huizhong-instrument', '汇中仪表', 'Metering & Instruments'),
  d('ruina-heat-188', '瑞纳热表 188 协议', 'Metering & Instruments'),
  d('baicheng-mbus-heat', '柏诚 M-BUS 热能表', 'Metering & Instruments'),
  d('sartorius-sbi', '赛多利斯天平 SBI 通讯协议', 'Metering & Instruments'),
  d('yaohua-xk3190-ds3', '上海耀华 XK3190-DS3', 'Metering & Instruments'),
  d('yaohua-xk3190-a9', '上海耀华 XK3190-A9', 'Metering & Instruments'),
  d('weighing-02', '串口监听称重协议（02 起始）', 'Metering & Instruments'),
  d('weighing-ff', '串口监听称重协议（FF 起始）', 'Metering & Instruments'),
  d('yilin-thermostat', '亿林温控器', 'Metering & Instruments'),
  d('hailin', '海林', 'Metering & Instruments'),
  d('central-ac-wired', '中央空调有线接口协议', 'Metering & Instruments'),
  d('sga400', 'SGA400', 'Metering & Instruments'),
  d('sa-d58m', 'SA-D58M 人体存在感应器', 'Metering & Instruments'),

  // PLC & automation
  d('shendong-43', '神东 43', 'PLC & Automation'),
  d('mingcheng-curtain', '北京名成中辉遮阳窗帘', 'PLC & Automation'),
  d('dian-et-bus', '德电 ET-BUS', 'PLC & Automation'),
  d('yaskawa', '安川', 'PLC & Automation'),
  d('beichen', '北宸', 'PLC & Automation'),
  d('xinje', '信捷', 'PLC & Automation'),
  d('mitsubishi-fx3u', 'Mitsubishi FX3U', 'PLC & Automation'),
  d('mitsubishi-fx485', 'Mitsubishi FX485', 'PLC & Automation'),
  d('mc-qna-3e', 'MC QnA-3E Binary', 'PLC & Automation', 5002),
  d('mc-qna-1e', 'MC QnA-1E Binary', 'PLC & Automation', 5002),
  d('ethernet-ip-cip', 'EtherNet/IP CIP', 'PLC & Automation', 44818),
  d('siemens-s7-200-ppi', 'Siemens S7-200 PPI', 'PLC & Automation'),
  d('siemens-s7', 'Siemens S7', 'PLC & Automation', 102),
  d('siemens-fetchwrite', 'Siemens Fetch/Write', 'PLC & Automation', 102),
  d('allen-bradley-df1', 'Allen-Bradley DF1', 'PLC & Automation'),
  d('ab-net', 'AB NET', 'PLC & Automation', 44818),
  d('omron-hostlink-fins', 'Omron HostLink-FINS', 'PLC & Automation'),
  d('omron-hostlink-cmode', 'Omron HostLink-C-Mode', 'PLC & Automation'),
  d('omron-fins', 'Omron FINS', 'PLC & Automation', 9600),
  d('omron-fins-udp', 'Omron FINS UDP', 'PLC & Automation', 9600),
  d('panasonic-mewtocol', 'Panasonic Mewtocol', 'PLC & Automation'),
  d('yokogawa-plc', 'Yokogawa PLC', 'PLC & Automation'),
  d('fuji-sph-net', 'Fuji SPH NET', 'PLC & Automation'),
  d('keyence-hostlink', 'Keyence 上位链路通讯', 'PLC & Automation'),
  d('keyence-mc-qna3e', 'Keyence MC QnA3E Binary', 'PLC & Automation', 5002),
  d('fatek', 'Fatek', 'PLC & Automation'),
  d('inovance-h5u', 'Inovance H5U', 'PLC & Automation'),
  d('beckhoff-ads', 'Beckhoff ADS', 'PLC & Automation', 48898),

  // OPC
  d('opc', 'OPC', 'OPC', 135),
  d('opc-ua', 'OPC UA', 'OPC', 4840),
  d('opc-da', 'OPC DA', 'OPC', 135),
  d('opc-xml-da', 'OPC XML DA', 'OPC', 80),

  // Power & energy
  d('iec104', 'IEC 60870-5-104', 'Power & Energy', 2404),
  d('iec61850', 'IEC 61850', 'Power & Energy', 102),
  d('ocpp-j-16', 'OCPP-J 1.6', 'Power & Energy', 80),

  // CNC & injection molding
  d('fanuc', 'FANUC', 'CNC & Injection Molding', 8193),
  d('knd', '凯恩帝', 'CNC & Injection Molding'),
  d('siemens-cnc', 'Siemens CNC', 'CNC & Injection Molding'),
  d('gsk', '广数', 'CNC & Injection Molding'),
  d('syntec', '新代', 'CNC & Injection Molding'),
  d('hongxun-injection', '弘讯注塑机', 'CNC & Injection Molding'),
  d('keqiang-injection', '科强注塑机', 'CNC & Injection Molding'),

  // Building automation
  d('bacnet', 'BACnet', 'Building Automation', 47808),
  d('bacnet-ip', 'BACnet/IP', 'Building Automation', 47808),
  d('bacnet-mstp', 'BACnet MS/TP', 'Building Automation'),
  d('bacnet-router', 'BACnet 路由', 'Building Automation'),
  d('hitachi-elevator', '日立电梯', 'Building Automation'),
  d('dooya-motor', '杜亚电机', 'Building Automation'),
  d('ebm', 'EBM', 'Building Automation'),
  d('daikin-ac-remote', '大金空调机远程监控', 'Building Automation'),
  d('lilin-elevator', '立林电梯', 'Building Automation'),
  d('jinma-ac', '金马空调', 'Building Automation'),
  d('snmp-client', 'SNMP Client', 'Building Automation', 161),
  d('aok-curtain-motor', '奥科窗帘电机', 'Building Automation'),
  d('asds-building', 'ASDS 楼宇智控 / 总控台通讯', 'Building Automation'),
  d('knx-ip', 'KNXnet/IP 智能照明', 'Building Automation', 3671),
  d('qy900e', '前沿电气 QY900E', 'Building Automation'),
  d('c-bus', 'C-BUS', 'Building Automation'),
  d('anlino', '安力诺', 'Building Automation'),
  d('bangqi-lighting', '邦奇智能照明接口协议', 'Building Automation'),

  // Solar, UPS & fire safety
  d('huawei-inverter', '华为逆变器', 'Solar, UPS & Fire Safety'),
  d('hopewind-inverter', '禾望逆变器', 'Solar, UPS & Fire Safety'),
  d('sungrow-inverter', '阳光电源逆变器', 'Solar, UPS & Fire Safety'),
  d('growatt-inverter', '格瑞特逆变器', 'Solar, UPS & Fire Safety'),
  d('megatec-ups', 'MegaTec 三相 UPS', 'Solar, UPS & Fire Safety'),
  d('santak-ups', '山特 UPS', 'Solar, UPS & Fire Safety'),
  d('aivida-emu', '爱唯达 EMU 电总版通讯', 'Solar, UPS & Fire Safety'),
  d('gst-fire', 'GST 海湾控制器', 'Solar, UPS & Fire Safety'),
  d('n-crt-fire', '火灾报警控制系统 N-CRT', 'Solar, UPS & Fire Safety'),
  d('siemens-fire', 'Siemens 消防专有技术协议', 'Solar, UPS & Fire Safety'),
  d('lingsuo-10fd', '菱索 10FD 消防控制板 485 通讯协议', 'Solar, UPS & Fire Safety'),
  d('alean-al74', '艾礼安 AL-74 报警主机', 'Solar, UPS & Fire Safety'),

  // Water & environment
  d('hjt212', 'HJ/T 212', 'Water & Environment'),
  d('hjt212-serial', 'HJ/T 212 串口监听', 'Water & Environment'),
  d('hjt212-network', 'HJ/T 212 网口监听', 'Water & Environment'),
  d('sl651-2014', 'SL 651-2014 水文监测', 'Water & Environment'),

  // Databases & IT
  d('sql-server', 'SQL Server', 'Databases & IT', 1433),
  d('mysql', 'MySQL', 'Databases & IT', 3306),
  d('access', 'Access', 'Databases & IT'),
  d('mqtt-client', 'MQTT 客户端', 'Databases & IT', 1883),
  d('http-client', 'HTTP 客户端', 'Databases & IT', 80),

  // Platform integrations
  d('amap', '高德地图', 'Platform Integrations', 80),
  d('dahua-http', '浙江大华 HTTP', 'Platform Integrations', 80),
  d('air-quality', '空气质量', 'Platform Integrations'),
  d('saifem-face-http', '赛菲姆人脸识别终端 HTTP 服务协议', 'Platform Integrations', 80),
  d('ema-openapi', 'EMA OpenApi', 'Platform Integrations', 80),
  d('mijia-platform', '咪家园智慧生活服务平台', 'Platform Integrations'),
  d('shanghai-diqin-tcp', '上海迪勤 TCP 通讯', 'Platform Integrations'),
  d('aike-gateway-api', '艾科采集网关数据接口', 'Platform Integrations'),
  d('changzhou-ruixin', '常州瑞信电控平台接口', 'Platform Integrations'),
  d('guangzhou-gas', '广州燃气智能采集平台接口', 'Platform Integrations'),
  d('shenzhen-langruiheng', '深圳朗锐恒服务平台', 'Platform Integrations'),
  d('infox-livestock', '英孚克斯畜牧养殖平台', 'Platform Integrations'),
  d('shandong-kede', '山东科德电子智能水电综合管理平台', 'Platform Integrations'),
  d('growatt-om', '古瑞瓦特逆变器运维平台', 'Platform Integrations'),
  d('weina-temperature', '威纳电气测温后台', 'Platform Integrations'),
  d('guangdong-deer-mqtt', '广东德尔 MQTT', 'Platform Integrations', 1883),
  d('inner-mongolia-coal', '内蒙古智能煤炭有限责任公司', 'Platform Integrations'),
  d('mengtai-aluminum', '蒙泰铝业日指标查询', 'Platform Integrations'),
];

export const DRIVER_CATEGORIES: IndustrialDriverCategory[] = Array.from(
  new Set(INDUSTRIAL_DRIVERS.map((driver) => driver.category)),
);

export function getDriverById(id: string): IndustrialDriver | undefined {
  return INDUSTRIAL_DRIVERS.find((driver) => driver.id === id.toLowerCase().trim());
}
