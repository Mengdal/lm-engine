import {
  getConnectorPropertiesForTarget,
  getFunctionsForTarget,
} from '../catalogs';

describe('EA-06 target-aware catalogs', () => {
  it('filters 2.4.2+ functions on eKuiper 2.4.1 but includes them on 2.4.2', () => {
    const fns241 = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.1',
      query: 'array_avg',
    });
    expect(fns241.some((fn) => fn.name === 'array_avg')).toBe(false);

    const fns242 = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.2',
      query: 'array_avg',
    });
    expect(fns242.some((fn) => fn.name === 'array_avg')).toBe(true);
  });

  it('does not misfilter SQL functions on reKuiper 1.0.0-rc5 and merges live runtime UDFs', () => {
    const fns = getFunctionsForTarget({
      engineFamily: 'rekuiper',
      version: '1.0.0-rc5',
      runtimeFunctions: [
        { name: 'custom_rekuiper_udf', signature: 'custom_rekuiper_udf(x)', description: 'Native UDF' },
        { name: 'array_avg', description: 'Duplicate should not duplicate' },
      ],
    });
    expect(fns.some((fn) => fn.name === 'array_avg')).toBe(true);
    expect(fns.filter((fn) => fn.name === 'array_avg')).toHaveLength(1);
    expect(fns.some((fn) => fn.name === 'custom_rekuiper_udf')).toBe(true);
  });

  it('flattens metadata documents and uses localized hints and examples', () => {
    const fns = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.2',
      locale: 'zh-CN',
      runtimeFunctions: [
        {
          functions: [
            {
              name: 'avg',
              example: 'avg(col1)',
              hint: { en_US: 'Average of values', zh_CN: '组中的平均值。空值不参与计算。' },
            },
            {
              name: 'custom_service_fn',
              example: 'custom_service_fn(x)',
              hint: { en_US: 'Custom service function', zh_CN: '自定义服务函数。' },
            },
          ],
        },
      ],
    });

    const avg = fns.find((fn) => fn.name === 'avg');
    expect(avg?.description).toBe('组中的平均值。空值不参与计算。');
    expect(avg?.examples).toEqual(['avg(col1)']);

    const custom = fns.find((fn) => fn.name === 'custom_service_fn');
    expect(custom?.description).toBe('自定义服务函数。');
    expect(custom?.signature).toBe('custom_service_fn(x)');
  });

  it('localizes built-in descriptions that node metadata does not report', () => {
    const lag = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.2',
      locale: 'zh-CN',
      query: 'lag',
    }).find((fn) => fn.name === 'lag');
    expect(lag?.description).toBe('获取上一行的值');

    const arrayAvg = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.2',
      locale: 'zh-CN',
      query: 'array_avg',
    }).find((fn) => fn.name === 'array_avg');
    expect(arrayAvg?.description).toBe('数组中数值元素的平均值');

    const lagEn = getFunctionsForTarget({
      engineFamily: 'ekuiper',
      version: '2.4.2',
      locale: 'en-US',
      query: 'lag',
    }).find((fn) => fn.name === 'lag');
    expect(lagEn?.description).toBe('Previous row value');
  });

  it('prefers live target metadata properties over static built-in defaults', () => {
    const live = [{ name: 'broker', type: 'string', control: 'text', default: 'tcp://live:1883' }];
    expect(
      getConnectorPropertiesForTarget({
        category: 'sources',
        connectorType: 'mqtt',
        liveProperties: live,
      }),
    ).toEqual(live);

    const fallback = getConnectorPropertiesForTarget({
      category: 'sources',
      connectorType: 'mqtt',
      liveProperties: [],
    });
    expect(fallback.length).toBeGreaterThan(0);
  });
});
