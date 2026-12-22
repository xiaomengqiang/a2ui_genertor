export default {
  title: {
    text: '股价（元）',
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
    axisPointer: {
      lineStyle: {
        color: '#DFDFDF',
      },
    },
    extraCssText: 'box-shadow:0 8px 24px 0 rgba(0,0,0,0.08);',
  },
  grid: {
    top: 32,
    right: 2,
    bottom: 0,
    left: 2,
    containLabel: true,
  },
  xAxis: {
    data: ['11/01', '11/03', '11/05', '11/07', '11/09', '11/11', '11/13', '11/15', '11/17', '11/19', '11/21', '11/23', '11/25', '11/26'],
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
    scale: true,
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
    splitLine: {
      lineStyle: {
        color: '#F3F3F3',
      },
    },
  },
  color: ['#2070F3', '#62B42E', '#715AFB'],
  series: [
    {
      name: '布林下轨',
      type: 'line',
      stack: 'bollinger',
      symbol: 'none',
      lineStyle: { opacity: 0 },
      data: [112, 113.5, 114.2, 115.8, 116.4, 118, 119.5, 121, 120.2, 122.4, 124, 125.6, 127.2, 128.5],
    },
    {
      name: '布林置信带',
      type: 'line',
      stack: 'bollinger',
      symbol: 'none',
      lineStyle: { opacity: 0 },
      areaStyle: {
        color: 'rgba(32,112,243,0.15)',
      },
      data: [14, 14.5, 15.2, 14.8, 15.6, 16, 15.4, 16.2, 15.8, 16.4, 15.5, 16, 15.6, 16.2],
    },
    {
      name: '收盘价',
      type: 'line',
      symbol: 'circle',
      symbolSize: 8,
      showSymbol: false,
      itemStyle: { opacity: 0 },
      emphasis: {
        itemStyle: {
          borderWidth: 2,
          color: '#FFFFFF',
          opacity: 1,
          borderColor: '#715AFB',
        },
      },
      data: [118.4, 121.2, 123.6, 122.1, 125.8, 128.4, 127.2, 130.5, 126.8, 131.6, 133.4, 136.2, 137.8, 139.4],
    },
  ],
};
