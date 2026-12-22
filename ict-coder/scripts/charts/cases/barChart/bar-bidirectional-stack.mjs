export default {
  title: {
    text: 'Percent(%)',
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
    data: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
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
  color: ['#2070F3', '#62B42E'],
  series: [
    {
      name: 'Domestic',
      type: 'bar',
      stack: 'stack',
      barWidth: 16,
      itemStyle: {
        borderRadius: [4, 4, 0, 0],
      },
      data: [33, 27, 31, 30, 37, 36, 42, 22, 17, 40, 42, 32],
    },
    {
      name: 'Abroad',
      type: 'bar',
      stack: 'stack',
      barWidth: 16,
      itemStyle: {
        borderRadius: [0, 0, 4, 4],
      },
      data: [-37, -7, -20, -15, -13, -7, -22, -12, -30, -33, -22, -7],
    },
  ],
};
