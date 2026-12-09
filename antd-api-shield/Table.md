# Table — antd API 屏蔽清单

- **antd → eview-react**: Table（@/shared 唯一映射包壳）
- **antd 完整 API**: 表级 `dataSource`/`columns`/`rowKey`/`pagination`/`loading`/`size`/`bordered`/`scroll(x,y)`/`rowSelection(selectedRowKeys,onChange,type,getCheckboxProps,fixed,preserveSelectedRowKeys,checkStrictly)`/`expandable(expandedRowRender,rowExpandable,expandedRowKeys,onExpand,expandIcon)`/`rowClassName`/`onRow`/`onChange(pagination,filters,sorter,extra)`/`sticky`/`showHeader`/`title`/`footer`/`summary`；列级 `title`/`dataIndex`/`key`/`width`/`fixed(left,right)`/`align`/`ellipsis`/`render(text,record,index)`/`sorter`/`filters`/`onFilter`/`colSpan`/`rowSpan`
- **eview-react 可转换**: `columns(title/key/width/align/allowSort/render/freezeCol)`/`dataset`/`enableCheckBox`/`checkedRows`(行序号数组)/`onRowCheck`/`enablePagination`/`pagingProps`/`onPageChange`/`enableLoading`/`emptyTableMsg`/`height`/`width`/`enableZebraCrossing`/`enableSort`/`onColumnSort`/`enableRowExpand`/`onRowExpend`/`freezeColPosition`/`virtualScroll`/`enableColumnCompareUpdate`/`onRowClick`/`selectedRowIndex`/`size`
- **需屏蔽**:
  - `rowSelection.getCheckboxProps`/`checkStrictly=false` — eview 无对应（仅 `disableCheckboxIds`）
  - `expandable.expandIcon`/`rowExpandable` — eview 无自定义展开图标入口/钩子
  - `rowSelection.type="radio"` 单选勾选 — 语义有差异，用 `selectedRowIndex` 替代
  - `summary`/`title`/`footer`/`sticky` — eview 无对应（spec 也禁 title/footer）
  - `rowClassName` 行类名注入 — eview 无对应（spec 已禁自定义行背景）
  - `scroll.x` 横向滚动阈值 + 列 `fixed` 同时左右两侧 — eview `freezeCol` 无条件冻结；**禁止同时设 `fixed:"left"`+`fixed:"right"`**
  - 列级 `filters`/`onFilter`/`filterMode`/`filterMultiple` — eview 列筛选是显隐筛选非按值过滤行，**禁用列数据过滤**
  - `colSpan`/`rowSpan` 合并单元格 — eview render 无支持
  - `responsive` — 无对应
  - `onChange(pagination,filters,sorter,extra)` 聚合回调 — eview 拆成独立回调
  - 全列设 `columns[].width` — eview 全列定宽显示异常，至少一列不设 width（机器验证硬 FAIL）
- **回调签名本质不同（高危）**: `render(text,record,index)` 取第 2 参 record → eview render `(cellValue,rowData,options,row,isEdit)`，行数据在 `row.rawData`，第 2 参是数组不是行对象，直接搬会 undefined
- **默认值反向坑（生成阶段必须显式声明）**:
  - 排序：未设 `sorter` 的列 eview 默认带排序箭头（`allowSort` 默认 true）— 非排序列必须显式 `allowSort:false`
  - 斑马纹：`enableZebraCrossing` 默认 true（antd 默认无）— 非显式开斑马纹须 `enableZebraCrossing:{false}`
  - 外层宽度：默认行内 `width:100%;height:100%` 撑破父容器 — 无显式容器宽度须 `width:"unset"`
  - columns 动态更新：`enableColumnCompareUpdate` 默认 false — columns 会变须显式 `true`

> 总览、横切类与决策汇总见 [README.md](./README.md)
