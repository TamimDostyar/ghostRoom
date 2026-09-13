#include <iostream>


using namespace std;

namespace NetworkResearch{
    class Network : public SystemWideBase::SystemBase{
        string ip;
        
        private:
            explicit Network(string ip){
                this->ip = ip;
            }
        public:
            void pingService(){
                
            }    


    }
}