package party.lm27.app;

import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LMUpdatePlugin.class);   // 앱 안 업데이트 (받기 · 설치 화면)
        super.onCreate(savedInstanceState);
    }
}
