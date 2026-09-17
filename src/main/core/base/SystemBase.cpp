#include <iostream>
#include <string>
#include "../../../header/core/base/SystemBase.hpp"


 /*
 
    BASE CLASS
 
 */


// use namespace to avoid too many definition
using namespace std;

// compiler finds windows then import windows otherwise unix
#if defined(_WIN32)
  #include <windows.h>
#else
  #include <sys/utsname.h>
#endif

namespace SystemWideBase {

    class SystemBase {
        private:
            string osName() {
                #if defined(_WIN32)
                        return "windows";
                #else
                        utsname info;
                        if (uname(&info) != 0) return "unknown";
                        return info.sysname;
                #endif
            }
        public:
            void showSystemType(){
                string os = osName();
                cout << os << endl;
            }

            string commandExecuter(string cmd){
                string os = osName();   

            }
        };
}

int main() {
    SystemWideBase::SystemBase systemBase;
    systemBase.showSystemType();
}