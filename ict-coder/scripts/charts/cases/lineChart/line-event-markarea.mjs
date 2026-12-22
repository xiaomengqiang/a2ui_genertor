export default {
  title: {
    text: '日活 UV（万人）',
    top: 0,
    left: 0,
    right: null,
    bottom: null,
    padding: [2, 0, 0, 2],
    textStyle: {
      color: '#777777',
      fontSize: 12,
      fontWeight: 'normal',
    },
  },
  legend: {
    icon: 'circle',
    top: 2,
    right: 6,
    left: null,
    itemGap: 16,
    itemWidth: 12,
    itemHeight: 8,
    textStyle: {
      color: '#777777',
    },
  },
  tooltip: {
    trigger: 'axis',
    borderRadius: 8,
    padding: 16,
    backgroundColor: '#FFFFFF',
    textStyle: {
      color: '#191919',
    },
    extraCssText: 'box-shadow:0 8px 24px 0 rgba(0,0,0,0.08);',
    axisPointer: {
      lineStyle: {
        color: '#DFDFDF',
      },
    },
  },
  grid: {
    top: 32,
    right: 2,
    bottom: 0,
    left: 2,
    containLabel: true,
  },
  xAxis: {
    data: ['11/05', '11/06', '11/07', '11/08', '11/09', '11/10', '11/11', '11/12', '11/13', '11/14'],
    axisLine: {
      lineStyle: {
        width: 2,
        color: '#DFDFDF',
      },
    },
    axisTick: {
      length: 3,
      lineStyle: {
        width: 2,
        color: '#DFDFDF',
      },
    },
    axisLabel: {
      color: '#AEAEAE',
    },
  },
  yAxis: {
    axisLine: { show: false },
    axisTick: { show: false },
    axisLabel: { color: '#AEAEAE' },
    splitLine: {
      lineStyle: { color: '#F3F3F3' },
    },
  },
  color: ['#2070F3'],
  series: [
    {
      name: '全站 UV',
      type: 'line',
      z: 3,
      symbol: 'circle',
      symbolSize: 8,
      showSymbol: false,
      itemStyle: { opacity: 0 },
      emphasis: {
        itemStyle: {
          borderWidth: 2,
          color: '#FFFFFF',
          opacity: 1,
          borderColor: '#2070F3',
        },
      },
      data: [48, 52, 56, 64, 92, 124, 178, 132, 82, 68],
      markArea: {
        silent: true,
        animation: false,
        data: [
          [
            {
              xAxis: '11/09',
              name: '大促爆发窗',
              itemStyle: {
                color: 'rgba(32,112,243,0.11)',
                borderWidth: 0,
              },
              label: {
                show: true,
                position: 'insideTop',
                color: '#1F2937',
                fontSize: 11,
                fontWeight: 500,
                distance: 8,
                backgroundColor: 'rgba(255,255,255,0.97)',
                borderColor: '#E5E7EB',
                borderWidth: 1,
                borderRadius: 6,
                padding: [4, 8],
                shadowBlur: 8,
                shadowOffsetY: 2,
                shadowColor: 'rgba(15,23,42,0.10)',
              },
            },
            {
              xAxis: '11/12',
            },
          ],
        ],
      },
    },
  ],
};
