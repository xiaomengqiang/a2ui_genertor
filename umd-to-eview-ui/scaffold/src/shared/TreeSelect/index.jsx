import EuiTreeSelect from "@cloudsop/eview-ui/TreeSelect";
import "./TreeSelect.css";

export default function TreeSelect(props) {
    const { className, ...restProps } = props;
    return <EuiTreeSelect className={`euiTreeSelect-custom ${className ?? ""}`} {...restProps} />;
}
