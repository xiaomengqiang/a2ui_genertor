export default {
  title: {
    text: '中断数',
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
    padding: 0,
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
      type: 'shadow',
      shadowStyle: {
        color: 'rgba(25,25,25,0.05)',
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
    data: ['变更1', '变更2', '变更3', '变更4'],
    axisLine: {
      lineStyle: {
        width: 2,
        color: '#DFDFDF',
      },
    },
    axisTick: {
      alignWithLabel: true,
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
  color: ['#2070F3', '#62B42E', '#715AFB', '#2CB8C9'],
  series: [
    {
      name: '中断terminal',
      type: 'bar',
      stack: '堆叠一',
      barWidth: 16,
      data: [33, 27, 31, 30],
    },
    {
      name: '非中断terminal',
      type: 'bar',
      stack: '堆叠一',
      barWidth: 16,
      itemStyle: {
        borderRadius: [4, 4, 0, 0],
      },
      data: [5, 8, 6, 7],
    },
    {
      name: '中断flow',
      type: 'bar',
      stack: '堆叠二',
      barWidth: 16,
      data: [23, 28, 18, 20],
    },
    {
      name: '非中断flow',
      type: 'bar',
      stack: '堆叠二',
      barWidth: 16,
      itemStyle: {
        borderRadius: [4, 4, 0, 0],
      },
      data: [5, 6, 7, 8],
    },
  ],
};
