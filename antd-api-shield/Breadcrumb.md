# Breadcrumb — antd API 屏蔽清单

- **antd → eview-react**: Crumbs（@/shared 包壳）
- **antd 完整 API**: `items[{title,href,path,className,dropdownProps,menu,onClick}]`/`separator`/`itemRender`/`params`；JSX `<Breadcrumb.Item>{children,href,overlay,onClick}</Breadcrumb.Item>`
- **eview-react 可转换**: `data[{title,url?,enable?,icon?}]`/`onClick(data,event)`(组件级)/`title`/`seprator`(官方拼错)/`splitIcon`/`countLimit`/`itemStyle`
- **需屏蔽**:
  - `items[].menu`（下拉子菜单） — eview 无对应
  - `items[].dropdownProps` — eview 无对应
  - `itemRender` — eview 无对等
  - `items[].className`（单项类名） — eview 仅有 itemStyle
  - `items[].onClick`（每项独立 onClick） — eview 只有组件级 onClick
  - `<Breadcrumb.Item overlay>` — eview 无对应
- **可重命名（高危易漏）**: `separator`→`seprator`（官方拼错）、`href`/`path`→`url`（title 同名掩护下 href 最易漏改）、子元素形态→拍平 `data=[{title}]`

> 总览、横切类与决策汇总见 [README.md](./README.md)
