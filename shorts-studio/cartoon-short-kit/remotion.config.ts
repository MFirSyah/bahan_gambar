import { Config } from "@remotion/cli/config";

// Default lossless intermediate format to prevent repeated lossy compression
Config.setVideoImageFormat("png");
Config.setOverwriteOutput(true);
Config.setChromiumOpenGlRenderer("angle");
// Conservative concurrency for AMD Ryzen 5 2400G / 16 GB RAM / RX 570 4 GB
Config.setConcurrency(2);
