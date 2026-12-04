import EuiCrumbs from "@cloudsop/eview-ui/Crumbs";
import "./Crumbs.css";

export default function Crumbs(props) {
    const { className, ...restProps } = props;
    return <EuiCrumbs className={`euiCrumbs-custom ${className ?? ""}`} {...restProps} />;
}
