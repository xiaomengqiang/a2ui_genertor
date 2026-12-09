# Pagination — antd API 屏蔽清单

- **antd → eview-react**: Paging
- **antd 完整 API**: `current`/`defaultCurrent`/`pageSize`/`defaultPageSize`/`total`/`showTotal(total, range)`/`showSizeChanger`/`pageSizeOptions`/`showQuickJumper`/`showLessItems`/`showTitle`/`size('default'|'small')`/`simple`/`disabled`/`onChange(page, pageSize)`/`onShowSizeChange`/`itemRender`/`hideOnSinglePage`/`responsive`/`align`/`rootClassName`
- **eview-react 可转换**: `recordCount`(必须)/`pageSize`/`currentPage`/`pageSizeOptions`/`onPageChange(currentPage)`/`onPageSizeChange(pageSize)`/`type('list'|'select')`/`enableGoInput`/`enablePageJumpTrigger`/`disabled`/`enableSelectedCount`/`splitPagination`/`recordCountDisp`
- **需屏蔽**:
  - `itemRender` — eview 无对等
  - `hideOnSinglePage` — eview 无对等
  - `showLessItems` — eview 无对等
  - `showTitle` — eview 无对等
  - `size` — eview Paging 无 size prop；紧凑分页用 `type="select"` 或外层 CSS 控制尺寸
  - `responsive` — eview 无对等
  - `align` — eview 用 `splitPagination`，语义不全对应
  - `simple` — eview 用 `type="select"` 部分对应但形态不同
- **可重命名（不屏蔽）**: `total`→`recordCount`、`current`→`currentPage`、`showSizeChanger`→`pageSizeOptions`、`showQuickJumper`→`enableGoInput`、`showTotal`→`recordCountDisp`、`onShowSizeChange`→`onPageSizeChange`

> 总览、横切类与决策汇总见 [README.md](./README.md)
