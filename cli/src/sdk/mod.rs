mod file_collector;
mod web_share;
pub use localsend::discovery::{DiscoveredDevice, HttpChannel};
pub use localsend::model::discovery::{DeviceType, ProtocolType};
pub use localsend::multicast::MulticastDevice;
pub use web_share::{WebShareConfig, WebShareServer};
