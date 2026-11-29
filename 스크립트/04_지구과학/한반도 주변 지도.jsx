(function () {
    var preset = $.global.worldMapPreset;
    try {
        $.global.worldMapPreset = "korea";
        $.evalFile(new File(new File($.fileName).parent.fsName + "/세계지도.jsx"));
    } finally {
        $.global.worldMapPreset = preset;
    }
})();
