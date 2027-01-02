package io.github.ccalice07.dailyrecord;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(HealthSleepPlugin.class); // our own plugin (Health Connect sleep), before the bridge starts
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
